"""BiblioCode multilingual UI translation service backed by MADLAD-400-3B-MT.

Cambios respecto a la versión anterior:
- El modelo se descarga y carga en un hilo al ARRANCAR (antes se cargaba en la primera petición y el
  navegador cancelaba por tiempo). Mientras carga, /translate responde 503 y /healthz dice "loading".
- Traducción por lotes reales (padding) en una sola llamada a generate(), en lugar de un texto a la vez.
- Caché persistente en disco (SQLite): cada texto se traduce una sola vez por idioma.

Mantén este servicio detrás del Nginx local; no publiques su puerto en el host.
"""
from __future__ import annotations

import hmac
import os
import re
import sqlite3
import threading
from typing import List

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

MODEL_ID = os.getenv("MODEL_ID", "google/madlad400-3b-mt")
API_KEY = os.getenv("BIBLIOCODE_TRANSLATION_API_KEY", "")
ALLOWED_ORIGINS = [x.strip() for x in os.getenv("BIBLIOCODE_ALLOWED_ORIGINS", "http://localhost,http://127.0.0.1").split(",") if x.strip()]
MAX_TEXTS = int(os.getenv("MAX_TEXTS_PER_REQUEST", "8"))
MAX_CHARS = int(os.getenv("MAX_CHARS_PER_TEXT", "1200"))
NUM_BEAMS = max(1, int(os.getenv("NUM_BEAMS", "1")))  # 1 = más rápido; 2-4 = algo más de calidad y bastante más lento en CPU
QUANTIZE = os.getenv("QUANTIZE", "0") == "1"          # int8 dinámico en CPU: ~2x más rápido, calidad algo menor
CACHE_DB = os.getenv("CACHE_DB", os.path.join(os.getenv("HF_HOME", "/models"), "translation-cache.sqlite"))
HF_HOME = os.getenv("HF_HOME", "/models")

app = FastAPI(title="BiblioCode Translation", version="2.0.0")
app.add_middleware(CORSMiddleware, allow_origins=ALLOWED_ORIGINS, allow_methods=["GET", "POST", "OPTIONS"], allow_headers=["Content-Type", "X-API-Key"])

_state = {"status": "loading", "error": None}
_model = None
_tokenizer = None
_gen_lock = threading.Lock()
_db_lock = threading.Lock()
_db: sqlite3.Connection | None = None


class TranslationPayload(BaseModel):
    texts: List[str] = Field(min_length=1, max_length=8)
    target: str = Field(min_length=2, max_length=3, pattern=r"^[a-z]{2,3}$")
    target3: str | None = Field(default=None, min_length=3, max_length=3, pattern=r"^[a-z]{3}$")


def check_key(x_api_key: str | None) -> None:
    if API_KEY and not hmac.compare_digest(x_api_key or "", API_KEY):
        raise HTTPException(status_code=401, detail="Invalid translation API key")


def db() -> sqlite3.Connection:
    global _db
    if _db is None:
        try:
            os.makedirs(os.path.dirname(CACHE_DB), exist_ok=True)
            _db = sqlite3.connect(CACHE_DB, check_same_thread=False)
        except Exception:  # sin disco escribible: caché en memoria
            _db = sqlite3.connect(":memory:", check_same_thread=False)
        _db.execute("CREATE TABLE IF NOT EXISTS t (target TEXT NOT NULL, src TEXT NOT NULL, out TEXT NOT NULL, PRIMARY KEY (target, src))")
        _db.commit()
    return _db


def cache_get(target: str, text: str) -> str | None:
    with _db_lock:
        row = db().execute("SELECT out FROM t WHERE target=? AND src=?", (target, text)).fetchone()
    return row[0] if row else None


def cache_put(target: str, text: str, out: str) -> None:
    with _db_lock:
        db().execute("INSERT OR REPLACE INTO t (target, src, out) VALUES (?,?,?)", (target, text, out))
        db().commit()


def _quantize_low_mem(module) -> None:
    """Convierte a int8 dinámico capa por capa partiendo de un modelo en bfloat16.

    quantize_dynamic exige pesos float32; hacerlo de golpe subiría el pico a ~12 GB. Aquí solo hay una capa en
    float32 a la vez, así que el pico queda en ~6 GB y el resultado ocupa ~3-4 GB.
    """
    import torch
    from torch import nn

    for name, child in list(module.named_children()):
        if isinstance(child, nn.Linear):
            child.float()
            quantized = torch.ao.quantization.quantize_dynamic(nn.Sequential(child), {nn.Linear}, dtype=torch.qint8)
            setattr(module, name, quantized[0])
        elif any(isinstance(m, nn.Linear) for m in child.modules()):
            _quantize_low_mem(child)
        else:
            child.float()  # embeddings, normalizaciones, etc.
    for param in module.parameters(recurse=False):
        param.data = param.data.float()
    for buf_name, buf in list(module.named_buffers(recurse=False)):
        if buf.is_floating_point():
            module._buffers[buf_name] = buf.float()


def _load_everything() -> None:
    global _model, _tokenizer
    try:
        import torch
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

        torch.set_num_threads(int(os.getenv("TORCH_THREADS", str(os.cpu_count() or 4))))
        _tokenizer = AutoTokenizer.from_pretrained(MODEL_ID, cache_dir=HF_HOME)
        gpu = torch.cuda.is_available()
        wanted = os.getenv("DTYPE", "bfloat16").lower()
        # CPU: float32 (~12 GB, rápido), o bfloat16 (~6 GB) y, con QUANTIZE=1, int8 capa por capa (~4 GB, rápido).
        # bfloat16 SIN cuantizar es muy lento en CPUs sin AVX512-BF16/AMX: no lo uses como modo final.
        dtype = torch.float16 if gpu else (torch.float32 if wanted == "float32" and not QUANTIZE else torch.bfloat16)
        model = AutoModelForSeq2SeqLM.from_pretrained(
            MODEL_ID,
            cache_dir=HF_HOME,
            torch_dtype=dtype,
            low_cpu_mem_usage=True,
            device_map="auto" if gpu else None,
        )
        if not gpu:
            model.to("cpu")
            if QUANTIZE:
                _quantize_low_mem(model)
        model.eval()
        _model = model
        _state["status"] = "ready"
        print(f"[translation] modelo {MODEL_ID} listo (gpu={gpu}, dtype={dtype}, int8={QUANTIZE and not gpu})", flush=True)
    except Exception as exc:  # noqa: BLE001 - se informa por /healthz y en los registros
        _state.update(status="error", error=f"{type(exc).__name__}: {exc}")
        print(f"[translation] ERROR al cargar el modelo: {exc}", flush=True)


@app.on_event("startup")
def _startup() -> None:
    threading.Thread(target=_load_everything, name="model-loader", daemon=True).start()


def require_ready() -> None:
    if _state["status"] == "error":
        raise HTTPException(status_code=500, detail=f"Model failed to load: {_state['error']}")
    if _state["status"] != "ready" or _model is None or _tokenizer is None:
        raise HTTPException(status_code=503, detail="Model is still loading", headers={"Retry-After": "10"})


def target_token(candidates: list[str]) -> str:
    vocab = _tokenizer.get_vocab()
    for code in candidates:
        if code and f"<2{code}>" in vocab:
            return code
    raise HTTPException(status_code=422, detail="This language is listed in ISO 639, but the installed translation model does not contain a target token for it. Choose a language supported by MADLAD-400.")


@app.get("/healthz")
@app.get("/api/translation/healthz")
def health():
    return {"ok": _state["status"] != "error", "status": _state["status"], "error": _state["error"], "model": MODEL_ID, "loaded": _model is not None, "beams": NUM_BEAMS, "quantized": QUANTIZE}


@app.get("/languages")
@app.get("/api/translation/languages")
def languages():
    require_ready()
    codes = sorted({m.group(1) for token in _tokenizer.get_vocab() if (m := re.fullmatch(r"<2([a-z]{2,3})>", token))})
    return {"model": MODEL_ID, "codes": codes, "count": len(codes)}


def _translate_batch(target: str, texts: list[str]) -> list[str]:
    import torch

    prompts = [f"<2{target}> {t}" for t in texts]
    inputs = _tokenizer(prompts, return_tensors="pt", padding=True, truncation=True, max_length=512)
    device = torch.device("cuda") if torch.cuda.is_available() else torch.device("cpu")
    inputs = {k: v.to(device) for k, v in inputs.items()}
    longest = int(inputs["input_ids"].shape[1])
    with _gen_lock, torch.inference_mode():
        output = _model.generate(**inputs, max_new_tokens=min(512, longest * 3 + 32), num_beams=NUM_BEAMS, do_sample=False)
    return [s.strip() for s in _tokenizer.batch_decode(output, skip_special_tokens=True)]


@app.post("/translate")
@app.post("/api/translation/translate")
def translate(payload: TranslationPayload, request: Request, x_api_key: str | None = Header(default=None)):
    check_key(x_api_key)
    texts = [str(t).strip() for t in payload.texts]
    if len(texts) > MAX_TEXTS or any(not t or len(t) > MAX_CHARS for t in texts):
        raise HTTPException(status_code=413, detail=f"Send 1–{MAX_TEXTS} non-empty text strings, each at most {MAX_CHARS} characters")
    require_ready()
    target = target_token([payload.target, payload.target3 or ""])
    results: list[str | None] = [cache_get(target, t) for t in texts]
    missing = sorted({t for t, r in zip(texts, results) if r is None}, key=len)  # textos de longitud parecida juntos = menos relleno
    if missing:
        for src, out in zip(missing, _translate_batch(target, missing)):
            cache_put(target, src, out or src)
        results = [cache_get(target, t) or t for t in texts]
    return {"translations": results, "target": target, "model": MODEL_ID}
