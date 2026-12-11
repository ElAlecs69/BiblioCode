// Social: amigos (seguir), bloqueos, reportes, rankings reales, búsqueda, sugerencias y perfil de otras personas.
// Todo cuelga de `profiles`: sin perfil no hay vida social. Todas las consultas están pensadas para decenas de millones de filas:
// recorren un índice y se detienen en LIMIT; los conteos y puestos tienen un tope (`rankCap`) para no recorrer ligas enteras.
import { conflict, forbidden, notFound, tooMany } from '../lib/errors.js';
import { likeEscape, plain } from '../lib/text.js';
import { cycleOf } from '../lib/time.js';
import { xpSeries } from './xp.js';
import { divOf } from './league.js';

const notBlocked = (me, other) => `NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ${me} AND b.blocked_id = ${other}) OR (b.blocker_id = ${other} AND b.blocked_id = ${me}))`;
const person = r => ({ id: r.user_id, name: r.display_name, username: r.username, country: r.country.trim(), avatar: r.avatar, xp: r.xp ?? 0 });
const COLS = 'p.user_id, p.display_name, p.username, p.country, p.avatar';
const cycleXp = cur => `CASE WHEN p.league_cycle = ${cur} THEN p.cycle_xp ELSE 0 END`;

const requireProfile = async (c, userId) => {
  const p = (await c.query('SELECT user_id FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE', [userId])).rows[0];
  if (!p) throw forbidden('profile_required', 'Primero crea tu perfil.');
};

// ───────────── amigos ─────────────
export async function follow(db, cfg, userId, targetId) {
  if (userId === targetId) throw conflict('invalid_target', 'No puedes agregarte a ti mismo.');
  return db.tx(async c => {
    await requireProfile(c, userId);                                          // el candado del perfil serializa el tope de amigos
    if (!(await c.query('SELECT 1 FROM profiles WHERE user_id = $1', [targetId])).rowCount) throw notFound('Esa persona no existe.');
    const bl = (await c.query('SELECT blocker_id FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)', [userId, targetId])).rows[0];
    if (bl) { if (bl.blocker_id === userId) throw forbidden('blocked', 'Desbloquea a esta persona para agregarla.'); throw notFound('Esa persona no existe.'); }   // no se revela quién bloqueó
    if ((await c.query('SELECT count(*)::int AS n FROM follows WHERE follower_id = $1', [userId])).rows[0].n >= cfg.social.maxFollowing) throw conflict('following_limit', `Puedes tener hasta ${cfg.social.maxFollowing} amigos.`);
    const r = await c.query('INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, targetId]);
    return { added: r.rowCount === 1 };
  });
}
export async function unfollow(db, userId, targetId) { await db.query('DELETE FROM follows WHERE follower_id = $1 AND followee_id = $2', [userId, targetId]); }

export async function friends(db, cfg, userId, { limit = 50, offset = 0 } = {}) {
  const cur = cycleOf(await db.now(), cfg.league.cycleDays);
  const { rows } = await db.query(
    `SELECT ${COLS}, ${cycleXp('$2')} AS xp FROM follows f JOIN profiles p ON p.user_id = f.followee_id
      WHERE f.follower_id = $1 AND ${notBlocked('$1', 'p.user_id')} ORDER BY f.created_at DESC, p.user_id LIMIT $3 OFFSET $4`, [userId, cur, limit, offset]);
  return rows.map(person);
}

// ───────────── bloquear / reportar ─────────────
export async function block(db, userId, targetId) {
  if (userId === targetId) throw conflict('invalid_target', 'No puedes bloquearte a ti mismo.');
  return db.tx(async c => {
    await requireProfile(c, userId);
    if (!(await c.query('SELECT 1 FROM profiles WHERE user_id = $1', [targetId])).rowCount) throw notFound('Esa persona no existe.');
    await c.query('INSERT INTO blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, targetId]);
    await c.query('DELETE FROM follows WHERE (follower_id = $1 AND followee_id = $2) OR (follower_id = $2 AND followee_id = $1)', [userId, targetId]);
    await c.query('DELETE FROM clan_invites WHERE (inviter_id = $1 AND invitee_id = $2) OR (inviter_id = $2 AND invitee_id = $1)', [userId, targetId]);
    // Si eres fundador y la persona bloqueada está en tu clan, sale del clan (y su aporte se descuenta).
    const cl = (await c.query('SELECT id, cycle_id FROM clans WHERE leader_id = $1 FOR NO KEY UPDATE', [userId])).rows[0];
    if (cl) {
      const m = (await c.query('DELETE FROM clan_members WHERE user_id = $2 AND clan_id = $1 RETURNING cycle_id, cycle_xp', [cl.id, targetId])).rows[0];
      if (m && m.cycle_id === cl.cycle_id) await c.query('UPDATE clans SET cycle_xp = GREATEST(0, cycle_xp - $2) WHERE id = $1', [cl.id, m.cycle_xp]);
    }
  });
}
export async function unblock(db, userId, targetId) { await db.query('DELETE FROM blocks WHERE blocker_id = $1 AND blocked_id = $2', [userId, targetId]); }
export async function blocked(db, cfg, userId) {
  const { rows } = await db.query(
    `SELECT ${COLS}, 0 AS xp FROM blocks b JOIN profiles p ON p.user_id = b.blocked_id WHERE b.blocker_id = $1 ORDER BY b.created_at DESC LIMIT 200`, [userId]);
  return rows.map(person);
}

export async function report(db, cfg, userId, targetId, reason, note) {
  if (userId === targetId) throw conflict('invalid_target', 'No puedes reportarte a ti mismo.');
  return db.tx(async c => {
    await requireProfile(c, userId);
    const t = (await c.query('SELECT username FROM profiles WHERE user_id = $1', [targetId])).rows[0];
    if (!t) throw notFound('Esa persona no existe.');
    const recent = (await c.query(`SELECT count(*)::int AS n FROM reports WHERE reporter_id = $1 AND created_at > now() - interval '1 day'`, [userId])).rows[0].n;
    if (recent >= cfg.social.reportsPerDay) throw tooMany('report_limit', 'Llegaste al máximo de reportes por hoy.');
    await c.query('INSERT INTO reports (reporter_id, target_id, target_username, reason, note) VALUES ($1, $2, $3, $4, $5)', [userId, targetId, t.username, reason, note]);
  });
}

// ───────────── perfil de otra persona ─────────────
const capped = async (db, sql, params, cap) => { const n = (await db.query(`SELECT count(*)::int AS n FROM (${sql} LIMIT ${cap}) t`, params)).rows[0].n; return { n, capped: n >= cap }; };

// Puesto de `p` dentro de su liga por EXP total (mundial o de su país). Se cuenta a quienes van delante, con tope.
async function rankTotal(db, cfg, p, country) {
  const cap = cfg.social.rankCap, base = [p.league_idx, p.xp_total], extra = country ? ' AND country = $3' : '';
  if (country) base.push(p.country);
  const a = await capped(db, `SELECT 1 FROM profiles WHERE league_idx = $1 AND xp_total > $2${extra}`, base, cap);
  if (a.capped) return { rank: cap + 1, capped: true };
  const b = await capped(db, `SELECT 1 FROM profiles WHERE league_idx = $1 AND xp_total = $2 AND user_id < $${base.length + 1}${extra}`, [...base, p.user_id], cap);
  return { rank: a.n + b.n + 1, capped: a.n + b.n >= cap };
}

export async function playerView(db, cfg, viewerId, targetId) {
  const p = (await db.query('SELECT * FROM profiles WHERE user_id = $1', [targetId])).rows[0];
  if (!p) return null;
  const me = viewerId === targetId;
  if (!me && (await db.query(`SELECT 1 FROM blocks b WHERE (b.blocker_id = $1 AND b.blocked_id = $2) OR (b.blocker_id = $2 AND b.blocked_id = $1)`, [viewerId, targetId])).rowCount) return null;
  const cap = cfg.social.rankCap;
  const [world, nat, following, followers, rel, clan] = await Promise.all([
    rankTotal(db, cfg, p, false), rankTotal(db, cfg, p, true),
    capped(db, 'SELECT 1 FROM follows WHERE follower_id = $1', [targetId], cap),
    capped(db, 'SELECT 1 FROM follows WHERE followee_id = $1', [targetId], cap),
    db.query(`SELECT EXISTS (SELECT 1 FROM follows WHERE follower_id = $1 AND followee_id = $2) AS following,
                     EXISTS (SELECT 1 FROM blocks WHERE blocker_id = $1 AND blocked_id = $2) AS blocked`, [viewerId, targetId]),
    db.query(`SELECT cl.id, cl.name, cl.emoji, cl.color, cl.member_count AS n FROM clan_members m JOIN clans cl ON cl.id = m.clan_id WHERE m.user_id = $1`, [targetId]),
  ]);
  const cur = cycleOf(await db.now(), cfg.league.cycleDays), stats = p.stats || {};
  return {
    id: p.user_id, me, name: p.display_name, username: p.username, country: p.country.trim(), avatar: p.avatar, createdAt: p.created_at.getTime(),
    xpTotal: p.xp_total, cycleXp: p.league_cycle === cur ? p.cycle_xp : 0,
    streak: stats.streak || 0, best: stats.best || 0, top3: stats.top3 || 0, lessons: stats.lessons || 0, courses: stats.courses || {},
    league: { level: p.league_level, idx: p.league_idx, div: divOf(p.league_level) },
    ranks: { world: world.rank, country: nat.rank, capped: world.capped || nat.capped },
    friends: following.n, followers: followers.n, countsCapped: following.capped || followers.capped,
    following: rel.rows[0].following, blockedByMe: rel.rows[0].blocked,
    clan: clan.rows[0] || null,
  };
}

export async function playerXp(db, viewerId, targetId) {
  if (viewerId !== targetId && (await db.query(`SELECT 1 FROM blocks b WHERE (b.blocker_id = $1 AND b.blocked_id = $2) OR (b.blocker_id = $2 AND b.blocked_id = $1)`, [viewerId, targetId])).rowCount) return null;
  return xpSeries(db, targetId);
}

// ───────────── rankings ─────────────
// scope: 'world' | 'country'; metric: 'total' (EXP de por vida) | 'cycle' (EXP de este ciclo). Siempre dentro de UNA liga (li).
// Solo se pueden ver los primeros `boardMax` puestos; tu propio puesto se calcula aparte (con tope).
export async function board(db, cfg, viewerId, { scope, country, li, metric, offset = 0, limit = 50 }) {
  const cur = cycleOf(await db.now(), cfg.league.cycleDays);
  offset = Math.min(offset, Math.max(0, cfg.social.boardMax - limit));
  const total = metric === 'total', col = total ? 'p.xp_total' : 'p.cycle_xp';
  const params = [li, viewerId], where = ['p.league_idx = $1', `${col} > 0`, notBlocked('$2', 'p.user_id')];
  if (!total) { params.push(cur); where.push(`p.league_cycle = $${params.length}`); }
  if (scope === 'country') { params.push(country); where.push(`p.country = $${params.length}`); }
  params.push(limit + 1, offset);
  const { rows } = await db.query(
    `SELECT ${COLS}, ${col} AS xp FROM profiles p WHERE ${where.join(' AND ')} ORDER BY ${col} DESC, p.user_id LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
  const more = rows.length > limit;
  const out = { rows: rows.slice(0, limit).map((r, i) => ({ ...person(r), rank: offset + i + 1, me: r.user_id === viewerId })), hasMore: more && offset + limit < cfg.social.boardMax, me: null };
  // Tu puesto en esta clasificación (si estás en esta liga y, en la nacional, en este país).
  const mp = (await db.query('SELECT * FROM profiles WHERE user_id = $1', [viewerId])).rows[0];
  if (mp && mp.league_idx === li && (scope !== 'country' || mp.country.trim() === country)) {
    const xp = total ? mp.xp_total : (mp.league_cycle === cur ? mp.cycle_xp : 0);
    if (xp > 0) {
      const cap = cfg.social.rankCap, mcol = total ? 'xp_total' : 'cycle_xp', ps = [li, xp];
      let extra = '';
      if (!total) { ps.push(cur); extra += ` AND league_cycle = $${ps.length}`; }
      if (scope === 'country') { ps.push(country); extra += ` AND country = $${ps.length}`; }
      const a = await capped(db, `SELECT 1 FROM profiles WHERE league_idx = $1 AND ${mcol} > $2${extra}`, ps, cap);
      const b = a.capped ? { n: 0 } : await capped(db, `SELECT 1 FROM profiles WHERE league_idx = $1 AND ${mcol} = $2 AND user_id < $${ps.length + 1}${extra}`, [...ps, mp.user_id], cap);
      out.me = { rank: a.n + b.n + 1, xp, capped: a.capped || a.n + b.n >= cap };
    } else out.me = { rank: null, xp: 0, capped: false };
  }
  return out;
}

// ───────────── búsqueda y sugerencias ─────────────
// Por PREFIJO (índices de prefijo de usuario y de nombre): devuelve los primeros resultados sin leer todas las coincidencias.
export async function search(db, viewerId, q) {
  q = plain(String(q ?? '').trim()).replace(/\s+/g, ' ');
  if (q.length < 2) return [];
  const like = likeEscape(q) + '%', seen = new Set(), out = [];
  const take = rows => { for (const r of rows) if (!seen.has(r.user_id) && out.length < 8) { seen.add(r.user_id); out.push(person({ ...r, xp: 0 })); } };
  const run = where => db.query(`SELECT ${COLS} FROM profiles p WHERE p.user_id <> $1 AND ${where} AND ${notBlocked('$1', 'p.user_id')} LIMIT 12`, [viewerId, like]);
  const exact = await db.query(`SELECT ${COLS} FROM profiles p WHERE p.username = $2 AND p.user_id <> $1 AND ${notBlocked('$1', 'p.user_id')}`, [viewerId, q]);
  take(exact.rows);
  take((await run('p.username LIKE $2')).rows);
  if (out.length < 8) take((await run('p.name_key LIKE $2')).rows);
  return out;
}

// Gente de tu país y de ligas cercanas que aún no es tu amiga. El punto de partida aleatorio reparte las sugerencias
// (si no, todos verían siempre a las mismas personas, las de menor id).
export async function suggestions(db, cfg, viewerId, n = 4) {
  const me = (await db.query('SELECT country, league_idx FROM profiles WHERE user_id = $1', [viewerId])).rows[0];
  if (!me) return [];
  const pivot = (await db.query('SELECT gen_random_uuid() AS u')).rows[0].u;
  const q = cmp => db.query(
    `SELECT ${COLS} FROM profiles p
      WHERE p.country = $2 AND p.league_idx BETWEEN $3 AND $4 AND p.user_id ${cmp} $5 AND p.user_id <> $1 AND p.xp_total > 0
        AND NOT EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = $1 AND f.followee_id = p.user_id) AND ${notBlocked('$1', 'p.user_id')}
      ORDER BY p.league_idx, p.user_id LIMIT $6`, [viewerId, me.country, Math.max(0, me.league_idx - 1), me.league_idx + 1, pivot, n]);
  const rows = (await q('>')).rows;
  if (rows.length < n) rows.push(...(await q('<=')).rows.slice(0, n - rows.length));
  return rows.map(r => person({ ...r, xp: 0 }));
}
