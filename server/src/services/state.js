// Progreso de la cuenta sincronizado entre dispositivos (control optimista por versión).
import { HttpError, bad } from '../lib/errors.js';

export async function getState(db, userId) {
  const r = (await db.query('SELECT version, data, updated_at FROM user_state WHERE user_id = $1', [userId])).rows[0];
  return r ? { version: r.version, data: r.data, updatedAt: r.updated_at.getTime() } : { version: 0, data: null, updatedAt: null };
}

// Escribe solo si `baseVersion` es la versión que el dispositivo vio por última vez. Si no, 409 con lo que hay en el servidor
// (el cliente decide cómo combinar y reintenta).
export async function putState(db, cfg, userId, baseVersion, data) {
  const json = JSON.stringify(data);
  if (Buffer.byteLength(json) > cfg.state.maxBytes) throw bad('state_too_large', 'El progreso es demasiado grande para sincronizarse.');
  const r = baseVersion === 0
    ? await db.query('INSERT INTO user_state (user_id, data) VALUES ($1, $2::jsonb) ON CONFLICT DO NOTHING RETURNING version, updated_at', [userId, json])
    : await db.query('UPDATE user_state SET data = $2::jsonb, version = version + 1, updated_at = now() WHERE user_id = $1 AND version = $3 RETURNING version, updated_at', [userId, json, baseVersion]);
  if (r.rowCount) return { version: r.rows[0].version, updatedAt: r.rows[0].updated_at.getTime() };
  throw new HttpError(409, 'state_conflict', 'Tu progreso cambió en otro dispositivo.', { current: await getState(db, userId) });
}
