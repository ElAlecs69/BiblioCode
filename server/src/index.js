// Punto de entrada del API: node server/src/index.js
import http from 'node:http';
import { loadDotenv, makeConfig } from './config.js';
loadDotenv();
const cfg = makeConfig();
const { createDb } = await import('./db.js');
const { migrate } = await import('./migrate.js');
const { createApp } = await import('./app.js');
const { createSessions } = await import('./auth/sessions.js');
const { createGoogleVerifier } = await import('./auth/google.js');
const { createTranslator } = await import('./translation/service.js');
const { startWorkerLoop } = await import('./worker.js');
const { serveStatic } = await import('./static.js');

if (!cfg.databaseUrl) { console.error('Falta DATABASE_URL (postgres://usuario:clave@host:5432/bibliocode).'); process.exit(1); }
if (!cfg.google.clientId) console.warn('[aviso] GOOGLE_CLIENT_ID no está definido: nadie podrá iniciar sesión.');
if (cfg.prod && !cfg.origins.length) console.warn('[aviso] ALLOWED_ORIGINS vacío: solo se aceptan peticiones del mismo origen.');

const db = createDb(cfg);
try { await db.syncClock(); } catch (e) { console.error(`No se pudo conectar a PostgreSQL (${e.code || e.message}). Revisa DATABASE_URL.`); process.exit(1); }
if (process.env.AUTO_MIGRATE !== '0') await migrate(db);
await db.ensureCurrentPartitions();

const sessions = createSessions(db, cfg), google = createGoogleVerifier({ clientId: cfg.google.clientId }), translator = createTranslator({ db, cfg });
if (!translator.configured()) console.warn('[aviso] Sin proveedor de traducción: define GEMINI_API_KEY (gratis en aistudio.google.com/apikey).');
const { handle } = createApp({ cfg, db, sessions, google, translator });

// En desarrollo (o con SERVE_STATIC=1) el mismo proceso sirve la app web; en producción lo hace Nginx/CDN.
const serveWeb = process.env.SERVE_STATIC ? process.env.SERVE_STATIC === '1' : !cfg.prod;
const isApi = url => url.startsWith('/api/') || url === '/healthz' || url === '/readyz';
const server = http.createServer((req, res) => (serveWeb && !isApi(req.url || '') ? serveStatic(req, res) : handle(req, res)));
server.keepAliveTimeout = 65000; server.headersTimeout = 66000; server.requestTimeout = 60000;
const stopWorker = process.env.WORKER_EMBEDDED === '1' ? startWorkerLoop(db, cfg) : () => {};
server.listen(cfg.port, cfg.host, () => console.log(`BiblioCode API en http://${cfg.host}:${cfg.port} · traducción: ${translator.providers().join(', ') || 'sin configurar'}`));

let closing = false;
async function shutdown(sig) {
  if (closing) return; closing = true; console.log(`${sig}: cerrando…`);
  stopWorker(); server.close(); setTimeout(() => process.exit(1), 15000).unref();
  await db.close(); process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM')); process.on('SIGINT', () => shutdown('SIGINT'));
