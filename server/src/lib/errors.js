// Errores con código HTTP. Los servicios lanzan estos; el servidor los convierte en JSON { error: { code, message } }.
export class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message);
    this.status = status; this.code = code; this.extra = extra;
  }
}
export const bad = (code, message) => new HttpError(400, code, message);
export const unauthorized = (message = 'Inicia sesión para continuar.') => new HttpError(401, 'unauthorized', message);
export const forbidden = (code, message) => new HttpError(403, code, message);
export const notFound = (message = 'No encontrado.') => new HttpError(404, 'not_found', message);
export const conflict = (code, message) => new HttpError(409, code, message);
export const tooLarge = (message = 'La petición es demasiado grande.') => new HttpError(413, 'too_large', message);
export const tooMany = (code, message, retryAfterSec) => new HttpError(429, code, message, retryAfterSec ? { retryAfterSec } : undefined);
export const unavailable = (code, message, retryAfterSec) => new HttpError(503, code, message, retryAfterSec ? { retryAfterSec } : undefined);
