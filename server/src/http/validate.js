// Validación de entradas sin dependencias. Todas lanzan 400 con un mensaje que se puede mostrar a la persona.
import { bad } from '../lib/errors.js';
import { cleanName } from '../lib/text.js';

const fail = (field, msg) => bad('invalid_' + field, msg);
export const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

export function int(x, field, { min = 0, max = Number.MAX_SAFE_INTEGER, optional = false } = {}) {
  if (x === undefined || x === null) { if (optional) return undefined; throw fail(field, `Falta «${field}».`); }
  if (typeof x !== 'number' || !Number.isInteger(x) || x < min || x > max) throw fail(field, `«${field}» debe ser un entero entre ${min} y ${max}.`);
  return x;
}
export function str(x, field, { min = 0, max = 200, re, optional = false, trim = true } = {}) {
  if (x === undefined || x === null) { if (optional) return undefined; throw fail(field, `Falta «${field}».`); }
  if (typeof x !== 'string') throw fail(field, `«${field}» debe ser texto.`);
  const s = trim ? x.trim() : x;
  if (s.length < min || s.length > max) throw fail(field, `«${field}» debe tener entre ${min} y ${max} caracteres.`);
  if (re && !re.test(s)) throw fail(field, `«${field}» no tiene un formato válido.`);
  return s;
}
export const uuid = (x, field = 'id') => str(x, field, { min: 36, max: 36, re: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i }).toLowerCase();

const RESERVED = new Set(['admin', 'administrator', 'root', 'soporte', 'support', 'ayuda', 'help', 'bibliocode', 'moderador', 'moderator', 'staff', 'sistema', 'system', 'null', 'undefined', 'me', 'yo']);
export function username(x, field = 'username') {
  const s = str(x, field, { min: 3, max: 20 }).toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(s)) throw fail(field, 'El usuario solo puede tener letras minúsculas, números y guion bajo (3 a 20).');
  if (RESERVED.has(s)) throw fail(field, 'Ese usuario no está disponible.');
  return s;
}
export function displayName(x, field = 'displayName') {
  const s = cleanName(str(x, field, { min: 1, max: 60, trim: false }));
  if (s.length < 2 || s.length > 20 || !/[\p{L}\p{N}]/u.test(s)) throw fail(field, 'El nombre debe tener entre 2 y 20 caracteres y alguna letra o número.');
  return s;
}
const regions = new Intl.DisplayNames(['en'], { type: 'region' });
export function country(x, field = 'country') {
  const s = str(x, field, { min: 2, max: 2 }).toUpperCase();
  let ok = /^[A-Z]{2}$/.test(s);
  if (ok) { try { ok = regions.of(s) !== s; } catch { ok = false; } }
  if (!ok) throw fail(field, 'País no válido.');
  return s;
}
const COLOR = /^#[0-9a-fA-F]{6}$/;
// El avatar es solo cosmético: se guarda una lista cerrada de campos con valores acotados (nada de HTML ni texto libre).
export function avatar(x, field = 'avatar') {
  if (!isObj(x)) throw fail(field, 'Avatar no válido.');
  const o = {};
  for (const k of ['bg', 'skin', 'hair', 'shirt']) {
    if (typeof x[k] !== 'string' || !COLOR.test(x[k])) throw fail(field, `Avatar: «${k}» debe ser un color #rrggbb.`);
    o[k] = x[k].toLowerCase();
  }
  if (x.aura === undefined || x.aura === null || x.aura === '') o.aura = '';
  else if (typeof x.aura === 'string' && COLOR.test(x.aura)) o.aura = x.aura.toLowerCase();
  else throw fail(field, 'Avatar: «aura» no es válida.');
  for (const [k, max] of [['style', 2], ['glass', 2], ['acc', 40]]) o[k] = int(x[k] ?? 0, `${field}.${k}`, { min: 0, max });
  return o;
}
export function tz(x, field = 'tz') { return str(x, field, { min: 1, max: 64, re: /^[A-Za-z0-9_+\-/]+$/ }); }
export function page(q, { max = 100, def = 30 } = {}) {
  const lim = q.get('limit') === null ? def : Number(q.get('limit')), off = q.get('offset') === null ? 0 : Number(q.get('offset'));
  if (!Number.isInteger(lim) || lim < 1 || lim > max) throw fail('limit', `«limit» debe ser un entero entre 1 y ${max}.`);
  if (!Number.isInteger(off) || off < 0 || off > 5000) throw fail('offset', '«offset» no es válido.');
  return { limit: lim, offset: off };
}
export function clanName(x, field = 'name') {
  const s = cleanName(str(x, field, { min: 1, max: 80, trim: false }));
  if (s.length < 3 || s.length > 24 || !/[\p{L}\p{N}]/u.test(s)) throw fail(field, 'El nombre del clan debe tener entre 3 y 24 caracteres y alguna letra o número.');
  return s;
}
