// Traducción para millones de usuarios con una API GRATUITA. Cómo se aguanta el cupo:
//  1) Caché COMPARTIDA (memoria + PostgreSQL): cada (idioma, texto) se traduce UNA vez para todos. El gasto depende de cuántos
//     textos distintos tiene la app, no de cuántas personas la usan. Los aciertos de caché no tocan al proveedor.
//  2) Peticiones iguales a la vez se unen en una sola llamada al proveedor.
//  3) Cadena de proveedores (Gemini → Google Translate → MyMemory): si uno agota su cupo se «enfría» y se usa el siguiente.
//  4) Tope diario propio opcional (TRANSLATION_DAILY_CHAR_BUDGET) y límite por IP en la ruta, para que el abuso no gaste el cupo de todos.
import crypto from 'node:crypto';
import { HttpError, bad, tooLarge, tooMany, unavailable } from '../lib/errors.js';
import { resolveLang, supportedCodes } from './langs.js';
import { QuotaError, AuthError, BadBatch, buildProviders } from './providers.js';

const sha = s => crypto.createHash('sha256').update(s).digest();
const MEM_MAX = 100000;

export function createTranslator({ db, cfg, providers = buildProviders(cfg), clock = Date.now }) {
  const t = cfg.translation;
  const mem = new Map(), inflight = new Map();
  const state = new Map(providers.map(p => [p.name, { until: 0, fails: 0 }]));
  let budgetDay = '', budgetUsed = 0;

  const key = (code, text) => code + '\0' + text;
  const remember = (k, v) => { mem.delete(k); mem.set(k, v); if (mem.size > MEM_MAX) mem.delete(mem.keys().next().value); };

  function chargeBudget(chars) {
    if (!t.dailyCharBudget) return;
    const day = new Date(clock()).toISOString().slice(0, 10);
    if (day !== budgetDay) { budgetDay = day; budgetUsed = 0; }
    if (budgetUsed + chars > t.dailyCharBudget) throw tooMany('translation_budget', 'Se alcanzó el tope diario de traducción automática. Vuelve mañana.', 3600);
    budgetUsed += chars;
  }

  async function callProvider(p, texts, lang) {
    try { return await p.translate(texts, lang); }
    catch (e) {
      if (e instanceof BadBatch && texts.length > 1) {                       // una tanda mala: se divide para salvar lo que sí se pueda traducir
        const mid = Math.ceil(texts.length / 2);
        return [...await callProvider(p, texts.slice(0, mid), lang), ...await callProvider(p, texts.slice(mid), lang)];
      }
      throw e;
    }
  }

  async function viaProviders(texts, lang) {
    const now = clock(); let quota = false, retry = 0, last = null;
    for (const p of providers) {
      const st = state.get(p.name);
      if (st.until > now) { quota = true; retry = Math.max(retry, Math.ceil((st.until - now) / 1000)); continue; }
      chargeBudget(texts.reduce((a, s) => a + s.length, 0));
      try {
        const out = await callProvider(p, texts, lang);
        if (out.length !== texts.length || out.some(s => typeof s !== 'string' || !s.trim())) throw new BadBatch('Traducción vacía.');
        st.fails = 0; return { out, provider: p.name };
      } catch (e) {
        last = e;
        if (e instanceof QuotaError) { st.fails++; const wait = Math.max(e.retryAfterSec * 1000, Math.min(3600e3, 30e3 * 2 ** Math.min(st.fails, 7))); st.until = clock() + wait; quota = true; retry = Math.max(retry, Math.ceil(wait / 1000)); console.warn(`[translate] ${p.name}: cupo agotado, se pausa ${Math.ceil(wait / 1000)} s`); }
        else if (e instanceof AuthError) { st.until = clock() + 600e3; console.error(`[translate] ${p.name}: ${e.message} — revisa la clave en el servidor`); }
        else if (e instanceof BadBatch) console.warn(`[translate] ${p.name}: ${e.message}`);
        else { st.until = clock() + 15e3; console.warn(`[translate] ${p.name}: ${e.message}`); }
      }
    }
    if (quota) throw tooMany('translation_quota', 'La traducción automática está al límite de su cupo gratuito. Se reintentará en un rato.', retry || 60);
    throw new HttpError(502, 'translation_failed', 'No se pudo traducir ahora mismo.' + (last ? '' : ''));
  }

  async function store(code, srcs, outs, provider) {
    srcs.forEach((s, i) => remember(key(code, s), outs[i]));
    await db.query(
      'INSERT INTO translation_cache (target, src_hash, src, out, provider) SELECT $1, h, s, o, $5 FROM unnest($2::bytea[], $3::text[], $4::text[]) AS u(h, s, o) ON CONFLICT DO NOTHING',
      [code, srcs.map(sha), srcs, outs, provider]).catch(e => console.warn('[translate] no se pudo guardar en caché:', e.message));
  }

  return {
    providers: () => providers.map(p => p.name),
    configured: () => providers.length > 0,
    health() {
      const now = clock();
      return { ok: providers.length > 0, status: providers.length ? 'ready' : 'error', error: providers.length ? null : 'No hay ningún proveedor de traducción configurado en el servidor.',
        providers: providers.map(p => ({ name: p.name, cooling: state.get(p.name).until > now })), cached: mem.size };
    },
    languages: () => ({ all: t.langs === 'all', codes: supportedCodes(t.langs), count: supportedCodes(t.langs).length, source: 'es' }),

    async translate({ texts, target, target3 }) {
      if (!providers.length) throw unavailable('translation_not_configured', 'La traducción automática no está configurada en el servidor.');
      if (!Array.isArray(texts) || !texts.length || texts.length > t.maxTexts) throw bad('invalid_texts', `Envía de 1 a ${t.maxTexts} textos.`);
      const src = texts.map(x => { if (typeof x !== 'string') throw bad('invalid_texts', 'Cada texto debe ser una cadena.'); return x.trim(); });
      if (src.some(x => !x)) throw bad('invalid_texts', 'No se admiten textos vacíos.');
      if (src.some(x => x.length > t.maxChars)) throw tooLarge(`Cada texto puede tener hasta ${t.maxChars} caracteres.`);
      const lang = resolveLang(t.langs, target, target3);
      if (!lang) throw new HttpError(422, 'unsupported_language', 'Este idioma no está disponible para traducción automática.');

      const uniq = [...new Set(src)], got = new Map(), waiting = [];
      for (const s of uniq) { const v = mem.get(key(lang.code, s)); if (v !== undefined) got.set(s, v); else waiting.push(s); }

      if (waiting.length) {
        const { rows } = await db.query('SELECT src, out FROM translation_cache WHERE target = $1 AND src_hash = ANY($2::bytea[])', [lang.code, waiting.map(sha)]);
        for (const r of rows) { got.set(r.src, r.out); remember(key(lang.code, r.src), r.out); }
      }
      const todo = uniq.filter(s => !got.has(s)), pending = [], fresh = [];
      for (const s of todo) { const p = inflight.get(key(lang.code, s)); if (p) pending.push(p.then(v => got.set(s, v))); else fresh.push(s); }
      if (fresh.length) {
        const job = viaProviders(fresh, lang).then(async ({ out, provider }) => { await store(lang.code, fresh, out, provider); return out; });
        fresh.forEach((s, i) => {
          const k = key(lang.code, s), p = job.then(out => out[i]);
          inflight.set(k, p); p.finally(() => inflight.delete(k)).catch(() => {});
          pending.push(p.then(v => got.set(s, v)));
        });
      }
      await Promise.all(pending);
      return { translations: src.map(s => got.get(s) ?? s), target: lang.code };
    },
  };
}
