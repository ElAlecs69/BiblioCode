import { loadDotenv, makeConfig } from './config.js';
loadDotenv();
const cfg = makeConfig();
const { createDb } = await import('./db.js');
const { migrate } = await import('./migrate.js');
const { startWorkerLoop } = await import('./worker.js');
if (!cfg.databaseUrl) { console.error('Falta DATABASE_URL.'); process.exit(1); }
const db = createDb(cfg); await db.syncClock(); await migrate(db);
const stop = startWorkerLoop(db, cfg); console.log('Worker de BiblioCode en marcha.');
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, async () => { stop(); await db.close(); process.exit(0); });
