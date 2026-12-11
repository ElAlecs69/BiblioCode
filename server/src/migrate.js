// Aplica las migraciones de server/migrations en orden, una sola vez cada una (tabla schema_migrations).
// Un candado consultivo evita que dos servidores migren a la vez al arrancar juntos.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

export async function migrate(db, log = console) {
  const client = await db.pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock(727274)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Map((await client.query('SELECT name, checksum FROM schema_migrations')).rows.map(r => [r.name, r.checksum]));
    const applied = [];
    for (const f of fs.readdirSync(DIR).filter(f => /^\d+_.*\.sql$/.test(f)).sort()) {
      const sql = fs.readFileSync(path.join(DIR, f), 'utf8'), sum = crypto.createHash('sha256').update(sql).digest('hex');
      if (done.has(f)) { if (done.get(f) !== sum) log.warn(`[migrate] ${f} cambió después de aplicarse; no se vuelve a ejecutar.`); continue; }
      await client.query('BEGIN');
      try { await client.query(sql); await client.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [f, sum]); await client.query('COMMIT'); }
      catch (e) { await client.query('ROLLBACK'); throw new Error(`Migración ${f} falló: ${e.message}`); }
      applied.push(f); log.log(`[migrate] aplicada ${f}`);
    }
    return applied;
  } finally { try { await client.query('SELECT pg_advisory_unlock(727274)'); } catch { /* conexión cerrada */ } client.release(); }
}
