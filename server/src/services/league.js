// Ligas por ciclos. Diseño (pensado para decenas de millones de personas):
//
//  · Cada persona está en exactamente UN grupo (profiles.league_group) de hasta `groupSize` rivales reales del mismo nivel.
//    No hay jugadores simulados: si hay poca gente, los grupos son pequeños y las reglas se escalan (ver `rules`).
//  · Un grupo se «liquida» UNA sola vez cuando su ciclo termina: se ordena por EXP, se deciden ascensos/descensos y se
//    guarda el resultado en cada perfil. La liquidación es perezosa (la dispara quien entra primero, o el worker) y
//    idempotente (candado + settled_at), así que no importa cuántos servidores lo intenten a la vez.
//  · Pasar al ciclo siguiente (`ensureCurrent`) ocurre cuando la persona vuelve a actuar; solo entonces entra a un grupo nuevo.
//    Así no se llenan grupos con cuentas abandonadas.
//
// Orden global de candados (siempre este, para que nunca haya interbloqueos):
//   1) league_groups  →  2) profiles (por user_id)  →  3) clans  →  4) clan_members
import { cycleById, cycleOf } from '../lib/time.js';

const DIV = ['III', 'II', 'I'];
export const divOf = level => DIV[level % 3];

// Cuántas personas ascienden / descienden según el tamaño real del grupo. Con el grupo completo: top 5 sube, últimos 3 bajan.
export const rules = (cfg, n) => ({
  promote: Math.min(cfg.league.promote, Math.floor(n * cfg.league.promote / cfg.league.groupSize)),
  demote: Math.min(cfg.league.demote, Math.floor(n * cfg.league.demote / cfg.league.groupSize)),
});
const maxLevel = cfg => cfg.league.leagues * 3 - 1;

// Entra a un grupo con lugar del nivel y ciclo dados (o crea uno). SKIP LOCKED reparte a quienes llegan a la vez en grupos distintos.
export async function placeInGroup(c, cfg, level, cycle) {
  const r = await c.query(
    `SELECT id FROM league_groups WHERE cycle = $1 AND level = $2 AND size < capacity AND settled_at IS NULL
     ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`, [cycle, level]);
  let id = r.rows[0]?.id;
  if (id == null) id = (await c.query('INSERT INTO league_groups (cycle, level, capacity) VALUES ($1, $2, $3) RETURNING id', [cycle, level, cfg.league.groupSize])).rows[0].id;
  await c.query('UPDATE league_groups SET size = size + 1 WHERE id = $1', [id]);   // el CHECK size <= capacity impide pasarse
  return id;
}

// Liquida un grupo cuyo ciclo ya terminó. Devuelve true si lo liquidó ahora. Seguro ante llamadas simultáneas.
export async function settleGroup(c, cfg, groupId, cur) {
  const g = (await c.query('SELECT id, cycle, settled_at FROM league_groups WHERE id = $1 FOR UPDATE', [groupId])).rows[0];
  if (!g || g.settled_at || g.cycle >= cur) return false;                          // ya liquidado, o su ciclo aún no termina
  const { rows } = await c.query(
    `SELECT user_id, cycle_xp, league_level, created_at FROM profiles WHERE league_group = $1 ORDER BY user_id FOR NO KEY UPDATE`, [groupId]);
  const sorted = [...rows].sort((a, b) => b.cycle_xp - a.cycle_xp || a.created_at - b.created_at || (a.user_id < b.user_id ? -1 : 1));
  const n = sorted.length, { promote, demote } = rules(cfg, n), top = maxLevel(cfg);
  const ids = [], lvls = [], res = [];
  sorted.forEach((p, i) => {
    // Sin EXP en el ciclo, bajas aunque seas el único: así nadie se queda en una liga sin estudiar. Con EXP, decide el puesto.
    const kind = p.cycle_xp === 0 ? 'down' : i < promote ? 'up' : i >= n - demote ? 'down' : 'stay';
    const to = Math.max(0, Math.min(top, p.league_level + (kind === 'up' ? 1 : kind === 'down' ? -1 : 0)));
    ids.push(p.user_id); lvls.push(to);
    res.push(JSON.stringify({ cycle: g.cycle, from: p.league_level, to, kind: to > p.league_level ? 'up' : to < p.league_level ? 'down' : 'stay', rank: i + 1, xp: p.cycle_xp, size: n, missed: 0 }));
  });
  if (ids.length) {
    await c.query(
      `UPDATE profiles p SET league_level = v.lvl, league_settled = true, last_result = v.res::jsonb
       FROM (SELECT unnest($1::uuid[]) AS id, unnest($2::int[]) AS lvl, unnest($3::text[]) AS res) v WHERE p.user_id = v.id`, [ids, lvls, res]);
  }
  await c.query('UPDATE league_groups SET settled_at = now() WHERE id = $1', [groupId]);
  return true;
}

// Deja el perfil (bloqueado para escribir) colocado en un grupo del ciclo actual, liquidando antes el viejo si hace falta.
// Devuelve la fila del perfil ya actualizada, o null si no hay perfil.
export async function ensureCurrent(c, cfg, userId, cur) {
  const peek = (await c.query('SELECT league_group, league_cycle, league_settled FROM profiles WHERE user_id = $1', [userId])).rows[0];
  if (!peek) return null;
  // Candado 1 (grupo) ANTES que el 2 (perfil). Solo si su grupo ya quedó atrás.
  if (peek.league_cycle < cur || peek.league_settled) await settleGroup(c, cfg, peek.league_group, cur);
  const row = (await c.query('SELECT * FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE', [userId])).rows[0];
  if (!row) return null;
  if (row.league_cycle >= cur && !row.league_settled) return row;                  // ya está en el ciclo actual
  // Si otro servidor con el reloj apenas adelantado ya liquidó su grupo, pasamos al ciclo siguiente a ese.
  const target = Math.max(cur, row.league_cycle + (row.league_settled ? 1 : 0));
  const missed = Math.max(0, target - (row.league_cycle + 1));                     // ciclos enteros sin actividad entre medias
  const level = Math.max(0, row.league_level - Math.min(3, missed));               // cada ciclo perdido resta una división (máx. 3)
  const gid = await placeInGroup(c, cfg, level, target);
  let lr = row.last_result;
  if (lr && missed && Number(lr.cycle) === row.league_cycle) { lr = { ...lr, to: level, missed: Math.min(3, missed), kind: level > lr.from ? 'up' : level < lr.from ? 'down' : 'stay' }; }
  const upd = await c.query(
    `UPDATE profiles SET league_level = $2, league_cycle = $3, league_group = $4, league_settled = false, cycle_xp = 0, last_result = $5
     WHERE user_id = $1 RETURNING *`, [userId, level, target, gid, lr ? JSON.stringify(lr) : null]);
  return upd.rows[0];
}

// Vista completa de la liga de una persona: su nivel, el ciclo y su grupo con puestos reales.
export async function leagueView(c, cfg, profile) {
  const members = (await c.query(
    `SELECT p.user_id, p.display_name, p.username, p.country, p.avatar, p.cycle_xp,
            EXISTS (SELECT 1 FROM blocks b WHERE b.blocker_id = $2 AND b.blocked_id = p.user_id) AS blocked
       FROM profiles p WHERE p.league_group = $1 ORDER BY p.cycle_xp DESC, p.created_at ASC, p.user_id ASC`,
    [profile.league_group, profile.user_id])).rows;
  const n = members.length, r = rules(cfg, n);
  const me = members.findIndex(m => m.user_id === profile.user_id);
  return {
    level: profile.league_level, idx: Math.floor(profile.league_level / 3), div: divOf(profile.league_level),
    cycle: cycleById(profile.league_cycle, cfg.league.cycleDays),
    cycleXp: profile.cycle_xp,
    group: {
      id: String(profile.league_group), size: n, promote: r.promote, demote: r.demote, rank: me + 1,
      members: members.map((m, i) => ({ id: m.user_id, name: m.display_name, username: m.username, country: m.country, avatar: m.avatar, xp: m.cycle_xp, rank: i + 1, me: m.user_id === profile.user_id, blocked: m.blocked })),
    },
    result: profile.last_result || null,
  };
}

export async function ackResult(c, userId, cycle) {
  const r = await c.query(`UPDATE profiles SET last_result = NULL WHERE user_id = $1 AND (last_result->>'cycle')::int = $2`, [userId, cycle]);
  return r.rowCount;
}

// Para el worker: liquida grupos vencidos en lotes (SKIP LOCKED → varios workers en paralelo sin pisarse).
export async function settleDue(db, cfg, batch = 50) {
  let total = 0;
  for (;;) {
    const { seen, done } = await db.tx(async c => {
      const cur = Math.floor((await c.now()) / 864e5 / cfg.league.cycleDays);
      const { rows } = await c.query('SELECT id FROM league_groups WHERE cycle < $1 AND settled_at IS NULL ORDER BY id LIMIT $2 FOR UPDATE SKIP LOCKED', [cur, batch]);
      let k = 0;
      for (const r of rows) if (await settleGroup(c, cfg, r.id, cur)) k++;
      return { seen: rows.length, done: k };
    });
    total += done;
    if (seen < batch) break;
  }
  return total;
}

// Mi liga al día: si el ciclo cambió, se liquida y paso al ciclo nuevo antes de mostrar el grupo.
export async function myLeague(db, cfg, userId) {
  return db.tx(async c => {
    const row = await ensureCurrent(c, cfg, userId, cycleOf(await c.now(), cfg.league.cycleDays));
    return row ? leagueView(c, cfg, row) : null;
  });
}
