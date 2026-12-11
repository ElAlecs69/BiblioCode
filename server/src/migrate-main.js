import { loadDotenv, makeConfig } from './config.js';
loadDotenv();
const cfg = makeConfig();
const { createDb } = await import('./db.js');
const { migrate } = await import('./migrate.js');
if (!cfg.databaseUrl) { console.error('Falta DATABASE_URL.'); process.exit(1); }
const db = createDb(cfg); const done = await migrate(db); console.log(done.length ? `Aplicadas: ${done.join(', ')}` : 'Base al día.'); await db.close();
