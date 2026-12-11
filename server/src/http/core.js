// Utilidades HTTP sin dependencias: router, lectura de JSON, cookies, IP del cliente y límite de tasa.
import { HttpError, bad, tooLarge, tooMany } from '../lib/errors.js';

// ───────── router ─────────
export function createRouter() {
  const routes = [];
  return {
    add(method, path, opts, fn) {
      const keys = [];
      const re = new RegExp('^' + path.replace(/:([a-zA-Z]+)/g, (_, k) => { keys.push(k); return '([^/]+)'; }) + '/?$');
      routes.push({ method, re, keys, opts: opts || {}, fn, path });
    },
    // Devuelve { route, params } | { methodNotAllowed: true } | null
    match(method, pathname) {
      let other = false;
      for (const r of routes) {
        const m = r.re.exec(pathname);
        if (!m) continue;
        if (r.method !== method) { other = true; continue; }
        const params = {};
        r.keys.forEach((k, i) => { try { params[k] = decodeURIComponent(m[i + 1]); } catch { params[k] = m[i + 1]; } });
        return { route: r, params };
      }
      return other ? { methodNotAllowed: true } : null;
    },
  };
}

// ───────── cuerpo JSON ─────────
export function readJson(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const len = Number(req.headers['content-length'] || 0);
    if (len > maxBytes) { req.resume(); return reject(tooLarge()); }
    const ct = String(req.headers['content-type'] || '');
    if (len !== 0 && !/^application\/json\b/i.test(ct)) { req.resume(); return reject(new HttpError(415, 'unsupported_media_type', 'Se esperaba application/json.')); }
    const chunks = []; let size = 0;
    req.on('data', c => { size += c.length; if (size > maxBytes) { reject(tooLarge()); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!size) return resolve({});
      let v;
      try { v = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return reject(bad('invalid_json', 'JSON no válido.')); }
      if (v === null || typeof v !== 'object' || Array.isArray(v)) return reject(bad('invalid_body', 'El cuerpo debe ser un objeto JSON.'));
      resolve(v);
    });
    req.on('error', reject);
  });
}

// ───────── cookies ─────────
export function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('='); if (i < 0) continue;
    const k = part.slice(0, i).trim(); if (!k || k in out) continue;
    try { out[k] = decodeURIComponent(part.slice(i + 1).trim()); } catch { /* cookie corrupta: se ignora */ }
  }
  return out;
}
export function cookieHeader(cfg, value, maxAgeSec) {
  return `${cfg.cookie.name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${cfg.cookie.secure ? '; Secure' : ''}`;
}

// ───────── IP del cliente ─────────
// Con N proxies de confianza, la IP real es la N-ésima desde el final de X-Forwarded-For (lo anterior lo puede falsear el cliente).
export function clientIp(req, cfg) {
  if (cfg.trustProxy > 0) {
    const xff = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
    const ip = xff[xff.length - cfg.trustProxy];
    if (ip) return ip;
  }
  return req.socket.remoteAddress || 'unknown';
}

// ───────── límite de tasa (ventana fija, en memoria del proceso) ─────────
// Con varios servidores cada uno cuenta por separado: es un freno contra abuso, no una cuota exacta. Para cuotas exactas, ponerlo en el borde (CDN/WAF).
export function createLimiter({ maxKeys = 500000 } = {}) {
  const buckets = new Map();
  const sweep = setInterval(() => { const now = Date.now(); for (const [k, b] of buckets) if (b.reset <= now) buckets.delete(k); }, 30000);
  sweep.unref();
  return {
    // Cuenta una petición contra `key`. Lanza 429 si pasa de `max` en `windowMs`.
    hit(key, max, windowMs = 60000) {
      const now = Date.now();
      let b = buckets.get(key);
      if (!b || b.reset <= now) {
        if (buckets.size >= maxKeys) buckets.clear();                      // protección de memoria ante un ataque con millones de IPs
        b = { n: 0, reset: now + windowMs }; buckets.set(key, b);
      }
      if (++b.n > max) throw tooMany('rate_limited', 'Demasiadas peticiones. Espera un momento e inténtalo de nuevo.', Math.max(1, Math.ceil((b.reset - now) / 1000)));
    },
    size: () => buckets.size,
    stop: () => clearInterval(sweep),
  };
}
