// Normalización de texto para búsquedas y unicidad (sin acentos, minúsculas, espacios simples).
export const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const nameKey = s => plain(s).replace(/\s+/g, ' ').trim();
// Escapa % _ \ para usar el texto dentro de un LIKE (el escape por defecto de Postgres es la barra invertida).
export const likeEscape = s => String(s).replace(/[\\%_]/g, m => '\\' + m);
// Limpia nombres que ve el público: sin caracteres de control ni de formato invisibles, espacios simples.
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
