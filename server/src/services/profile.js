// Perfil. Regla central: SIN PERFIL NO HAY LIGA NI CLAN. Crear el perfil y entrar a la liga es UNA sola transacción:
// o pasan las dos cosas o no pasa ninguna (no existe un estado intermedio «perfil sin liga»).
import { bad, conflict, forbidden, notFound } from '../lib/errors.js';
import { nameKey } from '../lib/text.js';
import { cycleOf } from '../lib/time.js';
import { ensureCurrent, leagueView, placeInGroup } from './league.js';
import { leaveOrDissolve } from './clans.js';

let TZ = null;
async function checkTz(db, tz) {
  if (!TZ) TZ = new Set((await db.query('SELECT name FROM pg_timezone_names')).rows.map(r => r.name));
  if (!TZ.has(tz)) throw bad('invalid_tz', 'Zona horaria no válida.');
  return tz;
}

const clanSummary = async (c, userId) => (await c.query(
  `SELECT cl.id, cl.name, cl.emoji, cl.color, cl.member_count AS n, (cl.leader_id = $1) AS leader
     FROM clan_members m JOIN clans cl ON cl.id = m.clan_id WHERE m.user_id = $1`, [userId])).rows[0] || null;

export async function counts(c, userId) {
  const r = (await c.query(
    `SELECT (SELECT count(*) FROM follows WHERE follower_id = $1)::int AS following,
            (SELECT count(*) FROM follows WHERE followee_id = $1)::int AS followers,
            (SELECT count(*) FROM blocks  WHERE blocker_id  = $1)::int AS blocked`, [userId])).rows[0];
  return r;
}

export const ownProfile = (row, cn, clan) => ({
  id: row.user_id, username: row.username, displayName: row.display_name, country: row.country.trim(), tz: row.tz, avatar: row.avatar,
  createdAt: row.created_at.getTime(), xpTotal: row.xp_total, stats: row.stats, importedXp: !!row.imported_at, counts: cn,
  clan: clan ? { id: clan.id, name: clan.name, emoji: clan.emoji, color: clan.color, n: clan.n, leader: clan.leader } : null,
});

// Todo lo que el cliente necesita al arrancar. Puede escribir: si el ciclo cambió, aquí se liquida y se pasa al ciclo nuevo.
export async function meView(db, cfg, userId) {
  return db.tx(async c => {
    const now = await c.now(), cur = cycleOf(now, cfg.league.cycleDays);
    const u = (await c.query('SELECT id, email, name, picture FROM users WHERE id = $1', [userId])).rows[0];
    if (!u) return null;
    const user = { id: u.id, email: u.email, name: u.name, picture: u.picture };
    const row = await ensureCurrent(c, cfg, userId, cur);
    if (!row) return { user, profile: null, serverTime: now };
    const [cn, clan] = [await counts(c, userId), await clanSummary(c, userId)];
    return { user, profile: ownProfile(row, cn, clan), league: await leagueView(c, cfg, row), serverTime: now };
  });
}

export async function usernameAvailable(db, name) {
  const r = await db.query('SELECT 1 FROM profiles WHERE username = $1', [name]);
  return r.rowCount === 0;
}

export async function createProfile(db, cfg, userId, input) {
  const tz = input.tz ? await checkTz(db, input.tz) : 'UTC';
  try {
    await db.tx(async c => {
      // Serializa dobles clics y pestañas simultáneas de la misma cuenta.
      const u = (await c.query('SELECT id, status FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId])).rows[0];
      if (!u || u.status !== 'active') throw forbidden('account_disabled', 'Esta cuenta no está disponible.');
      if ((await c.query('SELECT 1 FROM profiles WHERE user_id = $1', [userId])).rowCount) throw conflict('profile_exists', 'Ya tienes un perfil.');
      const cur = cycleOf(await c.now(), cfg.league.cycleDays);
      const gid = await placeInGroup(c, cfg, 0, cur);                       // entra a la liga más baja…
      await c.query(                                                         // …y se crea el perfil, todo o nada.
        `INSERT INTO profiles (user_id, username, display_name, name_key, country, tz, avatar, league_cycle, league_group)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [userId, input.username, input.displayName, nameKey(input.displayName), input.country, tz, JSON.stringify(input.avatar), cur, gid]);
    });
  } catch (e) {
    if (e.code === '23505' && e.constraint === 'profiles_username_key') throw conflict('username_taken', 'Ese usuario ya está en uso. Prueba con otro.');
    throw e;
  }
}

export async function patchProfile(db, cfg, userId, patch) {
  const tz = patch.tz ? await checkTz(db, patch.tz) : null;
  try {
    return await db.tx(async c => {
      const p = (await c.query('SELECT * FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE', [userId])).rows[0];
      if (!p) throw forbidden('profile_required', 'Primero crea tu perfil.');
      const set = [], vals = [userId];
      const add = (col, v) => { vals.push(v); set.push(`${col} = $${vals.length}`); };
      if (patch.username && patch.username !== p.username) {
        const last = p.username_changed_at?.getTime() ?? 0, now = await c.now();
        if (last && now - last < 7 * 864e5) throw conflict('username_cooldown', 'Solo puedes cambiar tu usuario una vez cada 7 días.');
        add('username', patch.username); set.push('username_changed_at = now()');
      }
      if (patch.displayName) { add('display_name', patch.displayName); add('name_key', nameKey(patch.displayName)); }
      if (patch.country) add('country', patch.country);
      if (tz) add('tz', tz);
      if (patch.avatar) add('avatar', JSON.stringify(patch.avatar));
      if (set.length) await c.query(`UPDATE profiles SET ${set.join(', ')} WHERE user_id = $1`, vals);
    });
  } catch (e) {
    if (e.code === '23505' && e.constraint === 'profiles_username_key') throw conflict('username_taken', 'Ese usuario ya está en uso. Prueba con otro.');
    throw e;
  }
}

// Estadísticas cosméticas del perfil (racha, lecciones, score por curso). Las informa el cliente: se acotan y NO afectan a ligas ni clanes.
export async function putStats(db, cfg, userId, s) {
  const courses = {};
  for (const [k, v] of Object.entries(s.courses)) if (cfg.courses.includes(k)) courses[k] = v;
  const clean = { streak: s.streak, best: Math.max(s.best, s.streak), top3: s.top3, lessons: s.lessons, courses };
  const r = await db.query('UPDATE profiles SET stats = $2 WHERE user_id = $1', [userId, JSON.stringify(clean)]);
  if (!r.rowCount) throw forbidden('profile_required', 'Primero crea tu perfil.');
}

// Borra la cuenta y TODO lo que cuelga de ella. Si eres fundador, el clan se disuelve (regla del producto).
// Orden de candados global: grupo de liga → perfil → clan. Por eso primero se bloquea el grupo y luego el perfil.
export async function deleteAccount(db, cfg, userId) {
  return db.tx(async c => {
    const peek = (await c.query('SELECT league_group FROM profiles WHERE user_id = $1', [userId])).rows[0];
    if (peek) await c.query('SELECT id FROM league_groups WHERE id = $1 FOR UPDATE', [peek.league_group]);
    const p = peek && (await c.query('SELECT league_group FROM profiles WHERE user_id = $1 FOR NO KEY UPDATE', [userId])).rows[0];
    if (p && p.league_group !== peek.league_group) { const e = new Error('el grupo cambió; se reintenta'); e.code = '40001'; throw e; }   // db.tx reintenta
    if (p) {
      await leaveOrDissolve(c, userId);
      await c.query('UPDATE league_groups SET size = size - 1 WHERE id = $1 AND settled_at IS NULL AND size > 0', [p.league_group]);
    }
    const r = await c.query('DELETE FROM users WHERE id = $1', [userId]);    // cascada: perfil, EXP, amigos, bloqueos, invitaciones, sesiones…
    if (!r.rowCount) throw notFound('La cuenta ya no existe.');
  });
}
