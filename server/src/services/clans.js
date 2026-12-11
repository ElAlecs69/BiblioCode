// Clanes. Las reglas duras las garantiza la base de datos (ver migración):
//   · una persona = un clan          → clan_members.user_id es PRIMARY KEY
//   · máximo 50 miembros             → CHECK clans_max_members + trigger que cuenta (ninguna carrera lo supera)
//   · el fundador es miembro         → FOREIGN KEY diferida clans_leader_is_member
//   · sin perfil no hay clan         → clan_members.user_id referencia profiles(user_id) con ON DELETE CASCADE
// El código añade mensajes claros y el orden de candados: perfil → clan → miembro.
import { bad, conflict, forbidden, notFound, tooMany } from '../lib/errors.js';
import { nameKey, likeEscape, plain } from '../lib/text.js';
import { cycleOf } from '../lib/time.js';

export const lockProfile = async (c, userId) => {
  const p = (await c.query('SELECT user_id, league_cycle FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE', [userId])).rows[0];
  if (!p) throw forbidden('profile_required', 'Primero crea tu perfil.');
  return p;
};
const mapDb = e => {
  if (e.code === '23505' && e.constraint === 'clans_name_key') return conflict('clan_name_taken', 'Ya existe un clan con ese nombre.');
  if (e.code === '23505' && e.constraint === 'clan_members_pkey') return conflict('already_in_clan', 'Ya estás en un clan. Sal de él para continuar.');
  if (e.code === '23514' && e.constraint === 'clans_max_members') return conflict('clan_full', 'El clan está lleno.');
  return e;
};
const wrap = async fn => { try { return await fn(); } catch (e) { throw mapDb(e); } };

const cardCols = `cl.id, cl.name, cl.emoji, cl.color, cl.description, cl.member_count, cl.created_at, cl.leader_id,
  CASE WHEN cl.cycle_id = $1 THEN cl.cycle_xp ELSE 0 END AS xp`;
const card = (r, cfg, mineId) => ({ id: r.id, name: r.name, emoji: r.emoji, color: r.color, desc: r.description, n: r.member_count, full: r.member_count >= cfg.clan.max, xp: r.xp, created: r.created_at.getTime(), mine: r.id === mineId });

// El EXP que gana un miembro cuenta para su clan SOLO mientras es miembro. Se llama dentro de la transacción del EXP.
// Invariante: clans.cycle_xp = suma del aporte (cycle_xp) de los miembros cuyo cycle_id es el del clan.
export async function creditClan(c, userId, n, cycleId) {
  const m = (await c.query('SELECT clan_id FROM clan_members WHERE user_id = $1', [userId])).rows[0];
  if (!m) return;
  const up = await c.query(                                                   // candado del clan ANTES que el del miembro
    `UPDATE clans SET cycle_xp = CASE WHEN cycle_id = $2 THEN cycle_xp + $3 ELSE $3 END, cycle_id = $2
      WHERE id = $1 AND cycle_id <= $2 RETURNING 1`, [m.clan_id, cycleId, n]);
  if (!up.rowCount) return;                                                    // el clan ya está en un ciclo más nuevo (reloj adelantado): no se mezcla
  await c.query(
    `UPDATE clan_members SET cycle_xp = CASE WHEN cycle_id = $3 THEN cycle_xp + $4 ELSE $4 END, cycle_id = $3 WHERE user_id = $1 AND clan_id = $2`,
    [userId, m.clan_id, cycleId, n]);
}

// Sale del clan; si eres fundador, el clan se disuelve para todos (regla del producto).
export async function leaveOrDissolve(c, userId) {
  const m = (await c.query('SELECT clan_id FROM clan_members WHERE user_id = $1', [userId])).rows[0];
  if (!m) return null;
  const cl = (await c.query('SELECT id, leader_id, cycle_id FROM clans WHERE id = $1 FOR NO KEY UPDATE', [m.clan_id])).rows[0];
  if (!cl) return null;
  const mem = (await c.query('SELECT cycle_id, cycle_xp FROM clan_members WHERE user_id = $1 AND clan_id = $2 FOR UPDATE', [userId, cl.id])).rows[0];
  if (!mem) return null;
  if (cl.leader_id === userId) { await c.query('DELETE FROM clans WHERE id = $1', [cl.id]); return { dissolved: true, clanId: cl.id }; }
  await c.query('DELETE FROM clan_members WHERE user_id = $1', [userId]);
  if (mem.cycle_id === cl.cycle_id) await c.query('UPDATE clans SET cycle_xp = GREATEST(0, cycle_xp - $2) WHERE id = $1', [cl.id, mem.cycle_xp]);
  return { dissolved: false, clanId: cl.id };
}

export const leave = (db, userId) => db.tx(async c => { await lockProfile(c, userId); return (await leaveOrDissolve(c, userId)) || { dissolved: false, clanId: null }; });

export async function create(db, cfg, userId, input) {
  return wrap(() => db.tx(async c => {
    const p = await lockProfile(c, userId);
    if ((await c.query('SELECT 1 FROM clan_members WHERE user_id = $1', [userId])).rowCount) throw conflict('already_in_clan', 'Ya estás en un clan. Sal de él para crear otro.');
    const cur = cycleOf(await c.now(), cfg.league.cycleDays);
    const id = (await c.query(
      `INSERT INTO clans (name, name_key, description, emoji, color, leader_id, cycle_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [input.name, nameKey(input.name), input.description, input.emoji, input.color, userId, cur])).rows[0].id;
    await c.query('INSERT INTO clan_members (user_id, clan_id, cycle_id) VALUES ($1, $2, $3)', [userId, id, cur]);   // el trigger deja member_count = 1
    return { id };
  }));
}

// Une a `userId` a `clanId` dentro de una transacción ya abierta (la usan «unirse» y «aceptar invitación»).
async function joinTx(c, cfg, userId, clanId) {
  if ((await c.query('SELECT 1 FROM clan_members WHERE user_id = $1', [userId])).rowCount) throw conflict('already_in_clan', 'Ya estás en un clan. Sal de él para unirte a otro.');
  const cl = (await c.query('SELECT id, member_count, leader_id FROM clans WHERE id = $1 FOR NO KEY UPDATE', [clanId])).rows[0];
  if (!cl) throw notFound('Ese clan ya no existe.');
  if (cl.member_count >= cfg.clan.max) throw conflict('clan_full', `El clan está lleno (${cfg.clan.max}/${cfg.clan.max}).`);
  if ((await c.query(`SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)`, [userId, cl.leader_id])).rowCount) throw forbidden('blocked', 'No puedes unirte a este clan.');
  await c.query('INSERT INTO clan_members (user_id, clan_id) VALUES ($1, $2)', [userId, clanId]);
}
export const join = (db, cfg, userId, clanId) => wrap(() => db.tx(async c => { await lockProfile(c, userId); await joinTx(c, cfg, userId, clanId); }));

export async function kick(db, cfg, leaderId, targetId) {
  return db.tx(async c => {
    await lockProfile(c, leaderId);
    const cl = (await c.query('SELECT id, cycle_id FROM clans WHERE leader_id = $1 FOR NO KEY UPDATE', [leaderId])).rows[0];
    if (!cl) throw forbidden('not_leader', 'Solo el fundador puede expulsar.');
    if (targetId === leaderId) throw conflict('cannot_kick_leader', 'El fundador no puede expulsarse; disuelve el clan.');
    const mem = (await c.query('DELETE FROM clan_members WHERE user_id = $1 AND clan_id = $2 RETURNING cycle_id, cycle_xp', [targetId, cl.id])).rows[0];
    if (!mem) throw notFound('Esa persona ya no está en tu clan.');
    if (mem.cycle_id === cl.cycle_id) await c.query('UPDATE clans SET cycle_xp = GREATEST(0, cycle_xp - $2) WHERE id = $1', [cl.id, mem.cycle_xp]);
  });
}

// ───────────── invitaciones (la persona invitada decide) ─────────────
export async function invite(db, cfg, leaderId, targetId) {
  return db.tx(async c => {
    await lockProfile(c, leaderId);
    const cl = (await c.query('SELECT id, member_count FROM clans WHERE leader_id = $1 FOR NO KEY UPDATE', [leaderId])).rows[0];
    if (!cl) throw forbidden('not_leader', 'Solo el fundador puede invitar.');
    if (targetId === leaderId) throw conflict('invalid_target', 'No puedes invitarte a ti mismo.');
    if (cl.member_count >= cfg.clan.max) throw conflict('clan_full', `Tu clan está lleno (${cfg.clan.max}/${cfg.clan.max}).`);
    if (!(await c.query('SELECT 1 FROM profiles WHERE user_id = $1', [targetId])).rowCount) throw notFound('Esa persona no existe.');
    if ((await c.query(`SELECT 1 FROM blocks WHERE (blocker_id = $1 AND blocked_id = $2) OR (blocker_id = $2 AND blocked_id = $1)`, [leaderId, targetId])).rowCount) throw forbidden('blocked', 'No puedes invitar a esta persona.');
    if ((await c.query('SELECT 1 FROM clan_members WHERE user_id = $1', [targetId])).rowCount) throw conflict('target_in_clan', 'Esa persona ya está en un clan.');
    const today = (await c.query(`SELECT count(*)::int AS n FROM clan_invites WHERE inviter_id = $1 AND created_at > now() - interval '1 day'`, [leaderId])).rows[0].n;
    if (today >= cfg.clan.invitesPerDay) throw tooMany('invite_limit', 'Llegaste al máximo de invitaciones por hoy.');
    const pending = (await c.query('SELECT count(*)::int AS n FROM clan_invites WHERE clan_id = $1 AND expires_at > now()', [cl.id])).rows[0].n;
    if (pending >= cfg.clan.maxPendingInvites) throw tooMany('too_many_pending', 'Tu clan tiene demasiadas invitaciones pendientes.');
    const exp = (await c.now()) + cfg.clan.inviteTtlDays * 864e5;
    await c.query(
      `INSERT INTO clan_invites (clan_id, inviter_id, invitee_id, expires_at) VALUES ($1, $2, $3, to_timestamp($4 / 1000.0))
       ON CONFLICT (clan_id, invitee_id) DO UPDATE SET inviter_id = EXCLUDED.inviter_id, created_at = now(), expires_at = EXCLUDED.expires_at`, [cl.id, leaderId, targetId, exp]);
  });
}

export async function myInvites(db, userId) {
  const { rows } = await db.query(
    `SELECT i.id, i.created_at, i.expires_at, cl.id AS clan_id, cl.name, cl.emoji, cl.color, cl.member_count, p.display_name AS inviter
       FROM clan_invites i JOIN clans cl ON cl.id = i.clan_id JOIN profiles p ON p.user_id = i.inviter_id
      WHERE i.invitee_id = $1 AND i.expires_at > now() ORDER BY i.created_at DESC LIMIT 20`, [userId]);
  return rows.map(r => ({ id: r.id, clan: { id: r.clan_id, name: r.name, emoji: r.emoji, color: r.color, n: r.member_count }, inviter: r.inviter, expires: r.expires_at.getTime() }));
}

export const acceptInvite = (db, cfg, userId, inviteId) => wrap(() => db.tx(async c => {
  await lockProfile(c, userId);
  const inv = (await c.query('SELECT clan_id FROM clan_invites WHERE id = $1 AND invitee_id = $2 AND expires_at > now() FOR UPDATE', [inviteId, userId])).rows[0];
  if (!inv) throw notFound('Esa invitación ya no está disponible.');
  await joinTx(c, cfg, userId, inv.clan_id);              // vuelve a comprobar cupo y demás AL ACEPTAR (no al invitar)
  await c.query('DELETE FROM clan_invites WHERE invitee_id = $1', [userId]);
  return { clanId: inv.clan_id };
}));
export const declineInvite = async (db, userId, inviteId) => { await db.query('DELETE FROM clan_invites WHERE id = $1 AND invitee_id = $2', [inviteId, userId]); };

// A quién puede invitar el fundador: sin búsqueda, sus amigos sin clan; con búsqueda, cualquiera sin clan.
// La búsqueda es por prefijo y toma primero un puñado de candidatos por índice (LIMIT) antes de filtrar: nunca ordena todas las coincidencias.
export async function inviteCandidates(db, cfg, leaderId, q = '') {
  const cl = (await db.query('SELECT id FROM clans WHERE leader_id = $1', [leaderId])).rows[0];
  if (!cl) throw forbidden('not_leader', 'Solo el fundador puede invitar.');
  q = plain(q.trim()).replace(/\s+/g, ' ');
  const params = [leaderId, cl.id];
  let source = `(SELECT followee_id AS user_id FROM follows WHERE follower_id = $1)`;
  if (q.length >= 2) {
    params.push(likeEscape(q) + '%');
    source = `((SELECT user_id FROM profiles WHERE username LIKE $3 ORDER BY username LIMIT 60) UNION (SELECT user_id FROM profiles WHERE name_key LIKE $3 ORDER BY name_key LIMIT 60))`;
  }
  const { rows } = await db.query(
    `SELECT p.user_id, p.display_name, p.username, p.country, p.avatar, p.xp_total, (f.follower_id IS NOT NULL) AS friend
       FROM ${source} cand JOIN profiles p ON p.user_id = cand.user_id LEFT JOIN follows f ON f.follower_id = $1 AND f.followee_id = p.user_id
      WHERE p.user_id <> $1
        AND NOT EXISTS (SELECT 1 FROM clan_members cm WHERE cm.user_id = p.user_id)
        AND NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = $1 AND b.blocked_id = p.user_id) OR (b.blocker_id = p.user_id AND b.blocked_id = $1))
        AND NOT EXISTS (SELECT 1 FROM clan_invites i WHERE i.clan_id = $2 AND i.invitee_id = p.user_id AND i.expires_at > now())
      ORDER BY friend DESC, p.xp_total DESC, p.user_id LIMIT 12`, params);
  return rows.map(r => ({ id: r.user_id, name: r.display_name, username: r.username, country: r.country.trim(), avatar: r.avatar, friend: r.friend }));
}

// ───────────── lectura ─────────────
export async function list(db, cfg, viewerId, { q = '', open = false, offset = 0, limit = 30 } = {}) {
  offset = Math.max(0, Math.min(2000, Math.trunc(Number(offset)) || 0)); limit = Math.max(1, Math.min(60, Math.trunc(Number(limit)) || 30));   // se interpolan en el SQL: SIEMPRE enteros acotados
  const cur = cycleOf(await db.now(), cfg.league.cycleDays);
  const mine = (await db.query('SELECT clan_id FROM clan_members WHERE user_id = $1', [viewerId])).rows[0]?.clan_id || null;
  const key = nameKey(q);
  const where = []; const params = [cur];
  if (key.length >= 2) { params.push((key.length >= 3 ? '%' : '') + likeEscape(key) + '%'); where.push(`cl.name_key LIKE $${params.length}`); }   // con 2 letras, solo prefijo (el índice trigram necesita 3)
  if (open) { params.push(cfg.clan.max); where.push(`cl.member_count < $${params.length}`); }
  const w = where.length ? ' AND ' + where.join(' AND ') : '';
  // Fase A: clanes con EXP en este ciclo (índice clans_rank). Fase B: el resto, por tamaño.
  const a = (await db.query(`SELECT ${cardCols} FROM clans cl WHERE cl.cycle_id = $1${w} ORDER BY cl.cycle_xp DESC, cl.id OFFSET ${offset} LIMIT ${limit}`, params)).rows;
  let rows = a;
  if (a.length < limit) {
    let countA = offset + a.length;
    if (!a.length && offset > 0) countA = (await db.query(`SELECT count(*)::int AS n FROM clans cl WHERE cl.cycle_id = $1${w}`, params)).rows[0].n;
    const off = Math.max(0, offset - countA);
    const b = (await db.query(`SELECT ${cardCols} FROM clans cl WHERE cl.cycle_id <> $1${w} ORDER BY cl.member_count DESC, cl.created_at, cl.id OFFSET ${off} LIMIT ${limit - a.length}`, params)).rows;
    rows = a.concat(b);
  }
  return { clans: rows.map(r => card(r, cfg, mine)), hasMore: rows.length === limit };
}

export async function detail(db, cfg, viewerId, clanId) {
  const cur = cycleOf(await db.now(), cfg.league.cycleDays);
  const cl = (await db.query(`SELECT ${cardCols}, (SELECT display_name FROM profiles WHERE user_id = cl.leader_id) AS leader_name FROM clans cl WHERE cl.id = $2`, [cur, clanId])).rows[0];
  if (!cl) return null;
  const mine = (await db.query('SELECT clan_id FROM clan_members WHERE user_id = $1', [viewerId])).rows[0]?.clan_id || null;
  const ms = (await db.query(
    `SELECT p.user_id, p.display_name, p.username, p.country, p.avatar, m.role, CASE WHEN m.cycle_id = $2 THEN m.cycle_xp ELSE 0 END AS xp
       FROM clan_members m JOIN profiles p ON p.user_id = m.user_id WHERE m.clan_id = $1
      ORDER BY xp DESC, m.joined_at, m.user_id`, [clanId, cur])).rows;
  return {
    ...card(cl, cfg, mine), leader: cl.leader_id, leaderName: cl.leader_name,
    members: ms.map(m => ({ id: m.user_id, name: m.display_name, username: m.username, country: m.country.trim(), avatar: m.avatar, xp: m.xp, leader: m.user_id === cl.leader_id, role: m.user_id === cl.leader_id ? 'leader' : m.role, me: m.user_id === viewerId })),
    viewerRole: mine === clanId ? (viewerId === cl.leader_id ? 'leader' : (ms.find(m => m.user_id === viewerId)?.role ?? 'member')) : null,
  };
}
export async function mineId(db, userId) { return (await db.query('SELECT clan_id FROM clan_members WHERE user_id = $1', [userId])).rows[0]?.clan_id || null; }

// Rol de una persona en SU clan: 'leader' (fundador) | 'coleader' | 'member'. null si no tiene clan. Sirve a chat y guerras.
export async function roleOf(q, userId) {
  const r = (await q.query(
    `SELECT m.clan_id, m.role, (cl.leader_id = m.user_id) AS is_leader FROM clan_members m JOIN clans cl ON cl.id = m.clan_id WHERE m.user_id = $1`, [userId])).rows[0];
  return r ? { clanId: r.clan_id, role: r.is_leader ? 'leader' : r.role } : null;
}

// Solo el fundador nombra o quita colíderes (máximo cfg.clan.coleaders). Orden de candados: perfil → clan → miembro.
export async function setRole(db, cfg, leaderId, targetId, role) {
  if (!['member', 'coleader'].includes(role)) throw bad('invalid_role', 'Rol no válido.');
  return db.tx(async c => {
    await lockProfile(c, leaderId);
    const cl = (await c.query('SELECT id FROM clans WHERE leader_id = $1 FOR NO KEY UPDATE', [leaderId])).rows[0];
    if (!cl) throw forbidden('not_leader', 'Solo el fundador puede nombrar colíderes.');
    if (targetId === leaderId) throw conflict('invalid_target', 'El fundador ya tiene todos los permisos.');
    const t = (await c.query('SELECT role FROM clan_members WHERE user_id = $1 AND clan_id = $2 FOR UPDATE', [targetId, cl.id])).rows[0];
    if (!t) throw notFound('Esa persona ya no está en tu clan.');
    if (role === 'coleader' && t.role !== 'coleader') {
      const n = (await c.query(`SELECT count(*)::int AS n FROM clan_members WHERE clan_id = $1 AND role = 'coleader'`, [cl.id])).rows[0].n;
      if (n >= cfg.clan.coleaders) throw conflict('too_many_coleaders', `Tu clan ya tiene ${cfg.clan.coleaders} colíderes.`);
    }
    await c.query('UPDATE clan_members SET role = $3 WHERE user_id = $1 AND clan_id = $2', [targetId, cl.id, role]);
  });
}
