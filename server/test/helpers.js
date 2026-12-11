import http from 'node:http';
import pg from 'pg';
import crypto from 'node:crypto';
import { makeConfig } from '../src/config.js';
import { createDb } from '../src/db.js';
import { migrate } from '../src/migrate.js';
import { createApp } from '../src/app.js';
import { createSessions } from '../src/auth/sessions.js';
import { createTranslator } from '../src/translation/service.js';

export const ADMIN = process.env.TEST_DATABASE_URL || '';
const quiet = process.env.TEST_VERBOSE ? console : { log() {}, warn() {}, error() {} };

export async function startTestServer({ translationProviders = [], env = {} } = {}) {
  const name = 'bc_test_' + crypto.randomBytes(5).toString('hex');
  const admin = new pg.Client({ connectionString: ADMIN }); await admin.connect(); await admin.query(`CREATE DATABASE ${name}`);
  const url = new URL(ADMIN); url.pathname = '/' + name;
  const cfg = makeConfig({ DATABASE_URL: url.href, GOOGLE_CLIENT_ID: 'test-client', ...env });
  cfg.rate.ipPerMin = 100000; cfg.rate.userPerMin = 100000; cfg.rate.routeScale = 1000;
  const db = createDb(cfg); await db.syncClock(); await migrate(db, quiet); await db.ensureCurrentPartitions();
  const sessions = createSessions(db, cfg);
  // Google falso: la «credencial» es "sub|nonce|email|name". La verificación real de firma se prueba aparte.
  const google = { configured: true, async verify(c) { const [sub, nonce, email, name] = c.split('|'); if (!sub || sub === 'bad') { const e = new Error('x'); e.status = 401; e.code = 'unauthorized'; throw Object.assign(new (await import('../src/lib/errors.js')).HttpError(401, 'unauthorized', 'Token de Google no válido.')); } return { sub, nonce, email, emailVerified: true, name: name || sub, picture: null }; } };
  const translator = createTranslator({ db, cfg, providers: translationProviders });
  const { handle, limiter } = createApp({ cfg, db, sessions, google, translator, log: quiet });
  const server = http.createServer(handle); await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { cfg, db, base, sessions, limiter, translator,
    async close() { server.close(); limiter.stop(); await db.close(); await admin.query(`DROP DATABASE ${name} WITH (FORCE)`); await admin.end(); } };
}

// Cliente con «cookie jar» mínimo.
export function client(base) {
  let cookie = '';
  const call = async (method, path, body, headers = {}) => {
    const r = await fetch(base + path, { method, headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body !== undefined ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) { const v = sc.split(';')[0]; cookie = v.endsWith('=') ? '' : v; }
    let json = null; try { json = await r.json(); } catch { /* sin cuerpo */ }
    return { status: r.status, body: json, headers: r.headers };
  };
  const c = { get: p => call('GET', p), post: (p, b = {}) => call('POST', p, b), put: (p, b = {}) => call('PUT', p, b), patch: (p, b) => call('PATCH', p, b), del: (p, b) => call('DELETE', p, b), raw: call,
    async login(sub, name) {
      const n = (await call('POST', '/api/auth/nonce', {})).body.nonce;
      return call('POST', '/api/auth/google', { credential: `${sub}|${n}|${sub}@x.com|${name || sub}` });
    } };
  return c;
}
export const AV = { bg: '#1cb0f6', skin: '#fcd5b0', hair: '#3a2a20', shirt: '#f2c63c', style: 0, glass: 1, acc: 0, aura: '' };
export async function newUser(base, sub, { username, country = 'MX', name } = {}) {
  const c = client(base); const l = await c.login(sub, name || sub);
  if (l.status !== 200) throw new Error('login falló ' + JSON.stringify(l.body));
  const r = await c.post('/api/profile', { username: username || sub.toLowerCase().replace(/[^a-z0-9_]/g, '_'), displayName: name || sub, country, tz: 'America/Mexico_City', avatar: AV });
  if (r.status !== 200) throw new Error('perfil falló ' + JSON.stringify(r.body));
  c.id = r.body.profile.id; return c;
}
