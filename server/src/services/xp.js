// EXP. UNA sola puerta para ganar EXP: `creditXp`. En una sola transacción actualiza, de forma consistente:
//   total de por vida · EXP del ciclo de liga · historial diario · aporte al clan.
// Si algo falla, no se actualiza nada; si el cliente reintenta el mismo lote, no se cuenta dos veces.
import { bad, conflict, forbidden } from '../lib/errors.js';
import { addDays, cycleStart, ymd } from '../lib/time.js';
import { cycleOf } from '../lib/time.js';
import { ensureCurrent } from './league.js';
import { creditClan } from './clans.js';

const localDay = async (c, ms, tz) => (await c.query('SELECT (to_timestamp($1 / 1000.0) AT TIME ZONE $2)::date AS d', [ms, tz])).rows[0].d;

export async function creditXp(db, cfg, userId, { device, seq, xp }) {
  return db.tx(async c => {
    const now = await c.now(), cur = cycleOf(now, cfg.league.cycleDays);
    const p = await ensureCurrent(c, cfg, userId, cur);                       // deja el perfil bloqueado y en el ciclo vigente
    if (!p) throw forbidden('profile_required', 'Primero crea tu perfil.');
    const day = await localDay(c, now, p.tz);
    const todayXp = async () => (await c.query('SELECT xp FROM xp_daily WHERE user_id = $1 AND day = $2', [userId, day])).rows[0]?.xp ?? 0;

    // Idempotencia: solo se acepta un número de lote MAYOR al último visto de ese dispositivo.
    const fresh = await c.query(
      `INSERT INTO xp_cursors (user_id, device_id, last_seq) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, device_id) DO UPDATE SET last_seq = EXCLUDED.last_seq, updated_at = now()
       WHERE xp_cursors.last_seq < EXCLUDED.last_seq RETURNING 1`, [userId, device, seq]);
    if (!fresh.rowCount) return { xpTotal: p.xp_total, cycleXp: p.cycle_xp, credited: 0, duplicate: true, capped: false, todayXp: await todayXp() };

    const before = await todayXp();
    const credited = Math.max(0, Math.min(xp, cfg.xp.maxPerDay - before));  // tope diario: el excedente se descarta
    if (credited > 0) {
      await c.query('INSERT INTO xp_daily (user_id, day, xp) VALUES ($1, $2, $3) ON CONFLICT (user_id, day) DO UPDATE SET xp = xp_daily.xp + EXCLUDED.xp', [userId, day, credited]);
      const u = (await c.query('UPDATE profiles SET xp_total = xp_total + $2, cycle_xp = cycle_xp + $2 WHERE user_id = $1 RETURNING xp_total, cycle_xp', [userId, credited])).rows[0];
      await creditClan(c, userId, credited, p.league_cycle);
      return { xpTotal: u.xp_total, cycleXp: u.cycle_xp, credited, duplicate: false, capped: credited < xp, todayXp: before + credited };
    }
    return { xpTotal: p.xp_total, cycleXp: p.cycle_xp, credited: 0, duplicate: false, capped: true, todayXp: before };
  });
}

// Una sola vez por perfil: convierte el progreso de cuando era invitado en EXP real (con los mismos topes diarios).
export async function importHistory(db, cfg, userId, { history }) {
  const months = [...new Set(Object.keys(history).map(d => d.slice(0, 7) + '-01'))];
  await db.ensurePartitions(months);                                          // las particiones de esos meses deben existir antes
  return db.tx(async c => {
    const now = await c.now(), cur = cycleOf(now, cfg.league.cycleDays);
    const p = await ensureCurrent(c, cfg, userId, cur);
    if (!p) throw forbidden('profile_required', 'Primero crea tu perfil.');
    if (p.imported_at) throw conflict('already_imported', 'Tu progreso anterior ya se importó.');
    const today = await localDay(c, now, p.tz), oldest = addDays(today, -cfg.xp.historyDays);
    const days = Object.keys(history).sort();
    if (days.some(d => d > today || d < oldest || Number.isNaN(Date.parse(d)))) throw bad('invalid_history', 'El historial tiene fechas fuera de rango.');
    const have = new Map((await c.query('SELECT day, xp FROM xp_daily WHERE user_id = $1 AND day = ANY($2::date[])', [userId, days])).rows.map(r => [r.day, r.xp]));
    const cycleFrom = ymd(new Date(cycleStart(p.league_cycle, cfg.league.cycleDays)));
    const rows = [];
    let total = 0, inCycle = 0;
    for (const d of days) {
      const give = Math.max(0, Math.min(history[d], cfg.xp.maxPerDay - (have.get(d) || 0)));
      if (!give) continue;
      rows.push([d, give]); total += give; if (d >= cycleFrom) inCycle += give;
    }
    if (total > cfg.xp.maxImport) throw bad('history_too_large', 'El historial supera el máximo permitido.');
    if (rows.length) {
      await c.query(
        `INSERT INTO xp_daily (user_id, day, xp) SELECT $1, unnest($2::date[]), unnest($3::int[])
         ON CONFLICT (user_id, day) DO UPDATE SET xp = xp_daily.xp + EXCLUDED.xp`, [userId, rows.map(r => r[0]), rows.map(r => r[1])]);
    }
    const u = (await c.query('UPDATE profiles SET xp_total = xp_total + $2, cycle_xp = cycle_xp + $3, imported_at = now() WHERE user_id = $1 RETURNING xp_total, cycle_xp', [userId, total, inCycle])).rows[0];
    if (inCycle) await creditClan(c, userId, inCycle, p.league_cycle);
    return { xpTotal: u.xp_total, cycleXp: u.cycle_xp, credited: total };
  });
}

// Series de EXP para las gráficas del perfil (últimos 7 días / 12 meses / 3 años) y los totales de hoy / mes / año.
export async function xpSeries(db, userId) {
  const p = (await db.query('SELECT tz FROM profiles WHERE user_id = $1', [userId])).rows[0];
  if (!p) return null;
  const now = await db.now();
  const today = (await db.query('SELECT (to_timestamp($1 / 1000.0) AT TIME ZONE $2)::date AS d', [now, p.tz])).rows[0].d;
  const y = +today.slice(0, 4), m = +today.slice(5, 7);
  const from = `${y - 2}-01-01`;
  const rows = (await db.query('SELECT day, xp FROM xp_daily WHERE user_id = $1 AND day BETWEEN $2 AND $3', [userId, from, today])).rows;
  const byDay = new Map(rows.map(r => [r.day, r.xp]));
  const sum = (pred) => rows.reduce((a, r) => a + (pred(r.day) ? r.xp : 0), 0);
  const days = [...Array(7)].map((_, i) => addDays(today, i - 6));
  const months = [...Array(12)].map((_, i) => { const d = new Date(Date.UTC(y, m - 1 - (11 - i), 1)); return d.toISOString().slice(0, 7); });
  const years = [y - 2, y - 1, y].map(String);
  return {
    today,
    day: { keys: days, vals: days.map(d => byDay.get(d) || 0) },
    month: { keys: months, vals: months.map(k => sum(d => d.startsWith(k))) },
    year: { keys: years, vals: years.map(k => sum(d => d.startsWith(k))) },
    periods: { day: byDay.get(today) || 0, month: sum(d => d.startsWith(today.slice(0, 7))), year: sum(d => d.startsWith(String(y))) },
  };
}
