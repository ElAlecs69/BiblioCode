// Servidor HTTP: seguridad común (CORS, CSRF por Origin, cabeceras), sesión, límites de tasa y manejo de errores.
import { HttpError } from './lib/errors.js';
import { createRouter, createLimiter, readJson, parseCookies, cookieHeader, clientIp } from './http/core.js';
import { registerRoutes } from './routes/index.js';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createApp({ cfg, db, sessions, google, translator, limiter = createLimiter(), log = console }) {
  const router = createRouter();
  registerRoutes(router, { cfg, db, sessions, google, translator });

  const send = (res, status, body, headers = {}) => {
    const data = JSON.stringify(body);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(data), ...headers });
    res.end(data);
  };

  async function handle(req, res) {
    const started = Date.now();
    // Cabeceras de seguridad en TODA respuesta de la API.
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    let route, status = 500;
    try {
      let url; try { url = new URL(req.url, 'http://localhost'); } catch { throw new HttpError(400, 'bad_url', 'URL no válida.'); }
      const origin = req.headers.origin;
      if (origin) {
        let host = ''; try { host = new URL(origin).host; } catch { /* origen inválido */ }
        const ok = (host && host === req.headers.host) || cfg.origins.includes(origin);
        if (ok) {
          res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Credentials', 'true');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS'); res.setHeader('Access-Control-Max-Age', '600');
        } else if (MUTATING.has(req.method)) throw new HttpError(403, 'origin_not_allowed', 'Origen no permitido.');   // defensa en profundidad contra CSRF
      }
      if (req.method === 'OPTIONS') { status = 204; res.writeHead(204); return res.end(); }

      const m = router.match(req.method, url.pathname);
      if (!m) throw new HttpError(404, 'not_found', 'Ruta no encontrada.');
      if (m.methodNotAllowed) throw new HttpError(405, 'method_not_allowed', 'Método no permitido.');
      route = m.route; const o = route.opts, ip = clientIp(req, cfg);

      if (!o.noLimit) limiter.hit('ip:' + ip, cfg.rate.ipPerMin);
      const ctx = { req, res, cfg, db, params: m.params, query: url.searchParams, body: {}, ip, user: null, token: null,
        setSession: token => res.setHeader('Set-Cookie', cookieHeader(cfg, token, sessions.maxAgeSec)),
        clearSession: () => res.setHeader('Set-Cookie', cookieHeader(cfg, '', 0)) };

      if (o.auth) {
        ctx.token = parseCookies(req.headers.cookie)[cfg.cookie.name];
        const s = ctx.token && await sessions.resolve(ctx.token);
        if (!s) { ctx.clearSession(); throw new HttpError(401, 'unauthorized', 'Inicia sesión para continuar.'); }
        ctx.user = { id: s.userId };
        if (s.refreshCookie) ctx.setSession(ctx.token);                         // sesión deslizante: renueva también la cookie
        limiter.hit('u:' + s.userId, cfg.rate.userPerMin);
      }
      if (o.limit) limiter.hit(`${o.limit.name}:${o.limit.by === 'ip' ? ip : ctx.user?.id ?? ip}`, Math.ceil(o.limit.max * cfg.rate.routeScale), o.limit.windowMs);
      if (MUTATING.has(req.method)) ctx.body = await readJson(req, o.maxBytes || 32 * 1024);

      const out = await route.fn(ctx);
      status = 200; send(res, 200, out ?? { ok: true });
    } catch (e) {
      const he = e instanceof HttpError ? e : null;
      let code = he?.status;
      if (!he) {
        if (e?.code === '57014') code = 503;                                      // statement_timeout: la base está saturada
        else if (e?.code === '53300' || e?.code === '57P03' || /timeout exceeded when trying to connect/i.test(e?.message || '')) code = 503;
        else code = 500;
        if (code === 500) log.error(`[api] ${req.method} ${route?.path || req.url?.split('?')[0]} →`, e);
      }
      status = code;
      const headers = {}; if (he?.extra?.retryAfterSec) headers['Retry-After'] = String(he.extra.retryAfterSec); else if (code === 503) headers['Retry-After'] = '5';
      if (!res.headersSent) {
        const { retryAfterSec, ...extra } = he?.extra || {};
        send(res, code, { error: { code: he?.code || (code === 503 ? 'busy' : 'internal'), message: he ? he.message : code === 503 ? 'El servidor está ocupado. Inténtalo de nuevo en unos segundos.' : 'Error interno. Inténtalo de nuevo.', ...extra } }, headers);
      }
    } finally {
      const ms = Date.now() - started;
      if (status >= 500 || ms > 1500) log.warn?.(`[api] ${req.method} ${route?.path || '?'} ${status} ${ms}ms`);
    }
  }
  return { handle, limiter };
}
