// Chat del clan. Solo los miembros leen y escriben. Se consulta por «sondeo» (el cliente pide lo nuevo cada pocos segundos con `after`):
// sin sockets que mantener abiertos, y cualquier servidor de la flota puede responder.
import { bad, forbidden, notFound, tooMany } from '../lib/errors.js';
import { cleanName } from '../lib/text.js';
import { roleOf } from './clans.js';

const msOf = col => `(extract(epoch FROM ${col}) * 1000)::bigint`;
const view = (r, viewerId) => ({ id: r.id, user: r.user_id, name: r.kind === 'system' ? '' : (r.name || r.author_name), kind: r.kind, body: r.body, at: r.at_ms, mine: !!viewerId && r.user_id === viewerId });

async function requireMember(q, userId, clanId) {
  const r = await roleOf(q, userId);
  if (!r || r.clanId !== clanId) throw forbidden('not_member', 'Solo los miembros del clan pueden ver su chat.');
  return r;
}

// after: mensajes con id mayor (sondeo) · before: página anterior · sin nada: los más recientes. Siempre en orden cronológico.
export async function list(db, cfg, userId, clanId, { after, before, limit } = {}) {
  await requireMember(db, userId, clanId);
  limit = Math.max(1, Math.min(100, Math.trunc(Number(limit)) || cfg.chat.pageSize));
  const where = ['m.clan_id = $1', `NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = $2 AND b.blocked_id = m.user_id) OR (b.blocker_id = m.user_id AND b.blocked_id = $2))`];
  const params = [clanId, userId];
  if (after != null) { params.push(after); where.push(`m.id > $${params.length}`); }
  else if (before != null) { params.push(before); where.push(`m.id < $${params.length}`); }
  const asc = after != null;
  const { rows } = await db.query(
    `SELECT m.id, m.user_id, m.kind, m.body, m.author_name, p.display_name AS name, ${msOf('m.created_at')} AS at_ms
       FROM clan_messages m LEFT JOIN profiles p ON p.user_id = m.user_id
      WHERE ${where.join(' AND ')} ORDER BY m.id ${asc ? 'ASC' : 'DESC'} LIMIT ${limit + 1}`, params);
  const more = rows.length > limit; if (more) rows.pop();
  if (!asc) rows.reverse();
  return { messages: rows.map(r => view(r, userId)), hasMore: asc ? false : more };
}

export const clean = s => cleanName(String(s ?? '')).slice(0, 2000);

export async function send(db, cfg, userId, clanId, text) {
  const body = clean(text);
  if (!body) throw bad('empty_message', 'Escribe un mensaje.');
  if (body.length > cfg.chat.maxLen) throw bad('message_too_long', `Máximo ${cfg.chat.maxLen} caracteres.`);
  return db.tx(async c => {
    await requireMember(c, userId, clanId);
    const now = await c.now();
    const last = (await c.query(`SELECT body, ${msOf('created_at')} AS at_ms FROM clan_messages WHERE user_id = $1 ORDER BY id DESC LIMIT 1`, [userId])).rows[0];
    if (last && now - last.at_ms < cfg.chat.minGapMs) throw tooMany('chat_slow', 'Vas muy rápido. Espera un momento.', 1);
    if (last && last.body === body && now - last.at_ms < cfg.chat.dupWindowMs) throw tooMany('chat_duplicate', 'Ya enviaste ese mensaje.', 5);
    const name = (await c.query('SELECT display_name FROM profiles WHERE user_id = $1', [userId])).rows[0]?.display_name || '';
    const r = (await c.query(
      `INSERT INTO clan_messages (clan_id, user_id, author_name, body, created_at) VALUES ($1, $2, $3, $4, to_timestamp($5 / 1000.0))
       RETURNING id, user_id, kind, body, author_name, ${msOf('created_at')} AS at_ms`, [clanId, userId, name, body, now])).rows[0];
    return { message: view({ ...r, name }, userId) };
  });
}

// El autor borra lo suyo; el fundador y los colíderes borran lo de cualquiera (moderación).
export async function remove(db, userId, clanId, messageId) {
  const me = await requireMember(db, userId, clanId);
  const m = (await db.query('SELECT user_id, kind FROM clan_messages WHERE id = $1 AND clan_id = $2', [messageId, clanId])).rows[0];
  if (!m) throw notFound('Ese mensaje ya no existe.');
  if (m.user_id !== userId && me.role === 'member') throw forbidden('not_moderator', 'Solo el fundador y los colíderes pueden borrar mensajes de otros.');
  await db.query('DELETE FROM clan_messages WHERE id = $1 AND clan_id = $2', [messageId, clanId]);
}

// Aviso automático (guerra iniciada / terminada). Se llama dentro de la transacción que lo provoca.
export async function postSystem(c, clanId, body, now) {
  if (!clanId) return;
  await c.query(`INSERT INTO clan_messages (clan_id, kind, body, created_at) VALUES ($1, 'system', $2, to_timestamp($3 / 1000.0))`, [clanId, String(body).slice(0, 500), now]);
}
