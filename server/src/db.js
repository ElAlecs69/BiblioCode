// Acceso a PostgreSQL. Un pool por proceso; las transacciones reintentan solas ante interbloqueos / fallos de serialización.
import pg from 'pg';
import { bad } from './lib/errors.js';
import { DAY } from './lib/time.js';

// bigint (xp_total, ids de grupo) llega como número (los valores reales caben de sobra en 2^53); date llega como 'YYYY-MM-DD'.
pg.types.setTypeParser(20, v => Number(v));
pg.types.setTypeParser(1082, v => v);

const RETRYABLE = new Set(['40001', '40P01']);

export function createDb(cfg) {
  const pool = new pg.Pool({
    connectionString: cfg.databaseUrl, max: cfg.db.poolMax, idleTimeoutMillis: 30000, connectionTimeoutMillis: 5000,
    ssl: cfg.db.ssl ? { rejectUnauthorized: false } : undefined, application_name: 'bibliocode-api',
    statement_timeout: cfg.db.statementTimeoutMs,
  });
  pool.on('error', e => console.error('[db] error en conexión inactiva:', e.message));

  // Reloj: la hora de la BASE DE DATOS manda (así varios servidores con relojes distintos coinciden en ciclos y días).
  // Se mide el desfase una vez por minuto en vez de preguntar la hora en cada petición. `db.clock` se puede reemplazar en pruebas.
  let offset = 0, offsetAt = -Infinity;
  const db = {
    pool,
    clock: () => Date.now() + offset,
    async syncClock() {
      const t0 = Date.now();
      const r = await pool.query('SELECT (extract(epoch FROM clock_timestamp()) * 1000)::bigint AS ms');
      const t1 = Date.now();
      offset = r.rows[0].ms - Math.round((t0 + t1) / 2); offsetAt = t1;
    },
    async now() { if (Date.now() - offsetAt > 6e4) await db.syncClock().catch(() => {}); return db.clock(); },
    query: (text, params) => pool.query(text, params),

    // Ejecuta fn(c) dentro de una transacción. c.query / c.now. Reintenta hasta 3 veces ante 40001/40P01.
    async tx(fn) {
      for (let attempt = 0; ; attempt++) {
        const client = await pool.connect();
        const c = { query: (t, p) => client.query(t, p), now: () => db.now() };
        let broken = false;
        try {
          await client.query('BEGIN');
          const out = await fn(c);
          await client.query('COMMIT');
          return out;
        } catch (e) {
          try { await client.query('ROLLBACK'); } catch { broken = true; }
          if (RETRYABLE.has(e.code) && attempt < 3) { await new Promise(r => setTimeout(r, 15 * 2 ** attempt + Math.random() * 25)); continue; }
          throw e;
        } finally { client.release(broken || undefined); }
      }
    },

    // Particiones mensuales de xp_daily. Solo se crean meses razonables (evita que un historial falso cree miles de tablas).
    _parts: new Set(),
    async ensurePartitions(months) {
      const now = await db.now(), lo = now - (cfg.xp.historyDays + 62) * DAY, hi = now + 62 * DAY;
      for (const m of new Set(months)) {
        const t = Date.parse(m);
        if (Number.isNaN(t) || t < lo || t > hi) throw bad('invalid_history', 'El historial tiene fechas fuera de rango.');
        if (db._parts.has(m)) continue;
        try { await pool.query('SELECT bc_ensure_xp_partition($1::date)', [m]); }
        catch (e) { if (e.code !== '42P07') throw e; }                // otro servidor la creó a la vez: está bien
        db._parts.add(m);
      }
    },
    // Mes actual y los dos siguientes (lo corren el arranque y el worker).
    async ensureCurrentPartitions() {
      const d = new Date(await db.now()), months = [];
      for (let i = 0; i < 3; i++) months.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1)).toISOString().slice(0, 10));
      await db.ensurePartitions(months);
    },
    close: () => pool.end(),
  };
  return db;
}
