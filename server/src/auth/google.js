// Verifica el ID token de «Ingresar con Google» EN EL SERVIDOR: firma (RS256, claves públicas de Google), emisor, audiencia, vigencia.
// Sin esto cualquiera podría fabricar un token y entrar como otra persona (el cliente solo decodificaba el JWT, sin comprobar la firma).
import crypto from 'node:crypto';
import { unauthorized } from '../lib/errors.js';

const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);
const CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const b64 = s => Buffer.from(s, 'base64url');

async function defaultFetchJwks() {
  const r = await fetch(CERTS_URL, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`JWKS HTTP ${r.status}`);
  const maxAge = Number(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '')?.[1]) || 3600;
  return { keys: (await r.json()).keys || [], maxAgeSec: maxAge };
}

export function createGoogleVerifier({ clientId, fetchJwks = defaultFetchJwks, clock = Date.now } = {}) {
  let keys = new Map(), validUntil = 0, lastForced = 0, inflight = null;

  async function refresh() {
    inflight ??= (async () => {
      try {
        const { keys: list, maxAgeSec } = await fetchJwks();
        const next = new Map();
        for (const jwk of list) if (jwk.kid && jwk.kty === 'RSA') next.set(jwk.kid, crypto.createPublicKey({ key: jwk, format: 'jwk' }));
        if (next.size) { keys = next; validUntil = clock() + Math.max(60, maxAgeSec) * 1000; }
      } finally { inflight = null; }
    })();
    return inflight;
  }
  async function keyFor(kid) {
    if (clock() >= validUntil) await refresh().catch(e => { if (!keys.size) throw e; });
    let k = keys.get(kid);
    if (!k && clock() - lastForced > 60000) { lastForced = clock(); await refresh(); k = keys.get(kid); }   // Google rotó claves: se relee (máx. 1 vez por minuto)
    return k;
  }

  return {
    configured: !!clientId,
    // Devuelve los datos de la cuenta si el token es auténtico; si no, lanza 401.
    async verify(idToken) {
      if (!clientId) throw unauthorized('El ingreso con Google no está configurado en el servidor.');
      const parts = typeof idToken === 'string' ? idToken.split('.') : [];
      if (parts.length !== 3 || idToken.length > 4096) throw unauthorized('Token de Google no válido.');
      let header, claims;
      try { header = JSON.parse(b64(parts[0]).toString()); claims = JSON.parse(b64(parts[1]).toString()); } catch { throw unauthorized('Token de Google no válido.'); }
      if (header.alg !== 'RS256' || !header.kid) throw unauthorized('Token de Google no válido.');
      let key;
      try { key = await keyFor(header.kid); } catch { throw new Error('No se pudieron obtener las claves de Google.'); }
      if (!key || !crypto.verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, b64(parts[2]))) throw unauthorized('Token de Google no válido.');
      const now = Math.floor(clock() / 1000);
      if (!ISSUERS.has(claims.iss) || claims.aud !== clientId) throw unauthorized('Token de Google no válido.');
      if (!(claims.exp > now - 30) || !(claims.iat <= now + 300)) throw unauthorized('El token de Google venció. Vuelve a intentarlo.');
      if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 64) throw unauthorized('Token de Google no válido.');
      return {
        sub: claims.sub, nonce: typeof claims.nonce === 'string' ? claims.nonce : '',
        email: typeof claims.email === 'string' ? claims.email.slice(0, 254) : null,
        emailVerified: claims.email_verified === true || claims.email_verified === 'true',
        name: typeof claims.name === 'string' ? claims.name.slice(0, 120) : null,
        picture: typeof claims.picture === 'string' && /^https:\/\//.test(claims.picture) ? claims.picture.slice(0, 500) : null,
      };
    },
  };
}
