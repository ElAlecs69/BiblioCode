// Sesiones opacas. El navegador guarda un token aleatorio en una cookie HttpOnly; la base solo guarda su SHA-256
// (si se filtrara la tabla, esos hashes no sirven para entrar). Con millones de usuarios activos se evita ir a la base
// en cada petición: hay una caché corta en memoria (la revocación en OTRO servidor tarda como máximo `cacheMs` en notarse).
import crypto from 'node:crypto';

const sha = t => crypto.createHash('sha256').update(t).digest();
const MAX_PER_USER = 10;

export function createSessions(db, cfg) {
  const s = cfg.session, cache = new Map();   // hex(hash) → { userId, until }
  const idleMs = s.idleDays * 864e5;

  const remember = (hex, userId) => {
    if (cache.size >= s.cacheMax) cache.delete(cache.keys().next().value);
    cache.set(hex, { userId, until: Date.now() + s.cacheMs });
  };

  return {
    maxAgeSec: s.idleDays * 86400,

    async create(userId, userAgent) {
      const token = crypto.randomBytes(32).toString('base64url'), h = sha(token);
      await db.tx(async c => {
        await c.query(
          `INSERT INTO sessions (token_hash, user_id, expires_at, absolute_expires_at, user_agent)
           VALUES ($1, $2, now() + $3::interval, now() + $4::interval, $5)`,
          [h, userId, `${s.idleDays} days`, `${s.absoluteDays} days`, (userAgent || '').slice(0, 300) || null]);
        // Tope de sesiones por persona: se conservan las más recientes.
        await c.query(
          `DELETE FROM sessions WHERE user_id = $1 AND token_hash NOT IN
             (SELECT token_hash FROM sessions WHERE user_id = $1 ORDER BY last_seen_at DESC LIMIT ${MAX_PER_USER})`, [userId]);
      });
      return token;
    },

    // → { userId, refreshCookie } o null si no hay sesión válida.
    async resolve(token) {
      if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
      const h = sha(token), hex = h.toString('hex'), hit = cache.get(hex);
      if (hit && hit.until > Date.now()) return { userId: hit.userId, refreshCookie: false };
      const r = (await db.query(
        `SELECT s.user_id, u.status, (now() - s.last_seen_at) > $2::interval AS stale
           FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = $1 AND s.expires_at > now() AND s.absolute_expires_at > now()`, [h, `${s.touchEveryMs} milliseconds`])).rows[0];
      if (!r || r.status !== 'active') { cache.delete(hex); return null; }
      remember(hex, r.user_id);
      if (r.stale) {                                                           // sesión deslizante: se renueva a lo sumo cada `touchEveryMs`
        db.query('UPDATE sessions SET last_seen_at = now(), expires_at = LEAST(absolute_expires_at, now() + $2::interval) WHERE token_hash = $1', [h, `${idleMs} milliseconds`]).catch(() => {});
      }
      return { userId: r.user_id, refreshCookie: !!r.stale };
    },

    async revoke(token) {
      if (typeof token !== 'string') return;
      const h = sha(token); cache.delete(h.toString('hex'));
      await db.query('DELETE FROM sessions WHERE token_hash = $1', [h]);
    },
    async revokeAll(userId) {
      for (const [k, v] of cache) if (v.userId === userId) cache.delete(k);
      await db.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
    },
    forget(userId) { for (const [k, v] of cache) if (v.userId === userId) cache.delete(k); },
  };
}

// ───── nonces del ingreso con Google (un solo uso) ─────
const NONCE_TTL = '15 minutes';
export async function issueNonce(db) {
  const nonce = crypto.randomBytes(18).toString('base64url');
  await db.query(`INSERT INTO auth_nonces (nonce_hash, expires_at) VALUES ($1, now() + $2::interval)`, [sha(nonce), NONCE_TTL]);
  return nonce;
}
export async function consumeNonce(db, nonce) {
  if (!nonce) return false;
  const r = await db.query('DELETE FROM auth_nonces WHERE nonce_hash = $1 AND expires_at > now() RETURNING 1', [sha(nonce)]);
  return r.rowCount === 1;
}

// ───── cuentas ─────
// Busca la cuenta por (proveedor, sub); si no existe la crea. Nunca por correo (puede cambiar y no identifica).
export async function loginWithGoogle(db, claims) {
  const find = async () => (await db.query(
    `SELECT i.user_id, u.status FROM identities i JOIN users u ON u.id = i.user_id WHERE i.provider = 'google' AND i.subject = $1`, [claims.sub])).rows[0];
  let row = await find();
  if (!row) {
    try {
      await db.tx(async c => {
        const id = (await c.query('INSERT INTO users (email, email_verified, name, picture) VALUES ($1, $2, $3, $4) RETURNING id', [claims.email, claims.emailVerified, claims.name, claims.picture])).rows[0].id;
        const ins = await c.query(`INSERT INTO identities (provider, subject, user_id) VALUES ('google', $1, $2) ON CONFLICT DO NOTHING`, [claims.sub, id]);
        if (!ins.rowCount) throw Object.assign(new Error('carrera de registro'), { race: true });   // dos pestañas a la vez: gana la primera
      });
    } catch (e) { if (!e.race) throw e; }
    row = await find();
  }
  if (row.status !== 'active') return { suspended: true };
  await db.query('UPDATE users SET email = $2, email_verified = $3, name = $4, picture = $5, last_login_at = now() WHERE id = $1', [row.user_id, claims.email, claims.emailVerified, claims.name, claims.picture]);
  return { userId: row.user_id };
}
