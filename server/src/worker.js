// Mantenimiento periódico: liquida ligas vencidas, borra sesiones/nonces/invitaciones caducadas y asegura las particiones de EXP.
// Se puede ejecutar aparte (npm run worker, varias réplicas sin pisarse) o dentro del servidor con WORKER_EMBEDDED=1.
import { settleDue } from './services/league.js';
import { settleDue as settleWars } from './services/clan-war.js';
import { sweep as sweepDuels } from './services/duels.js';

async function purge(db, table, where, batch = 5000) {
  let total = 0;
  for (;;) {
    const r = await db.query(`DELETE FROM ${table} WHERE ctid IN (SELECT ctid FROM ${table} WHERE ${where} LIMIT ${batch})`);
    total += r.rowCount; if (r.rowCount < batch) return total;
  }
}

export async function runMaintenance(db, cfg, log = console) {
  const out = {};
  await db.ensureCurrentPartitions();
  out.settled = await settleDue(db, cfg);
  out.sessions = await purge(db, 'sessions', 'expires_at < now() OR absolute_expires_at < now()');
  out.nonces = await purge(db, 'auth_nonces', 'expires_at < now()');
  out.invites = await purge(db, 'clan_invites', "expires_at < now() - interval '1 day'");
  out.wars = await settleWars(db, cfg);
  out.duels = await sweepDuels(db, cfg);
  out.chat = await purge(db, 'clan_messages', `created_at < now() - interval '${Math.max(1, Math.trunc(cfg.chat.retentionDays))} days'`);
  out.oldDuels = await purge(db, 'duels', "state <> 'active' AND COALESCE(ended_at, created_at) < now() - interval '90 days'");
  if (out.settled || out.sessions || out.wars) log.log('[worker]', JSON.stringify(out));
  return out;
}

export function startWorkerLoop(db, cfg, everyMs = 60000, log = console) {
  let stopped = false, timer;
  const tick = async () => {
    try { await runMaintenance(db, cfg, log); } catch (e) { log.error('[worker] error:', e.message); }
    if (!stopped) { timer = setTimeout(tick, everyMs); timer.unref?.(); }
  };
  timer = setTimeout(tick, 5000); timer.unref?.();
  return () => { stopped = true; clearTimeout(timer); };
}
