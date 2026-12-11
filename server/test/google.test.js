import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createGoogleVerifier } from '../src/auth/google.js';

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' };
const b = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const sign = (claims, key = privateKey, kid = 'k1') => {
  const body = b({ alg: 'RS256', kid, typ: 'JWT' }) + '.' + b(claims);
  return body + '.' + crypto.sign('RSA-SHA256', Buffer.from(body), key).toString('base64url');
};
const now = Math.floor(Date.now() / 1000);
const good = { iss: 'https://accounts.google.com', aud: 'cid', sub: '123', exp: now + 600, iat: now, nonce: 'n1', email: 'a@b.com', email_verified: true, name: 'Ana' };
let fetches = 0;
const v = createGoogleVerifier({ clientId: 'cid', fetchJwks: async () => { fetches++; return { keys: [jwk], maxAgeSec: 3600 }; } });

test('acepta un token bien firmado y devuelve la cuenta', async () => {
  const c = await v.verify(sign(good));
  assert.equal(c.sub, '123'); assert.equal(c.nonce, 'n1'); assert.equal(c.emailVerified, true);
  await v.verify(sign(good)); assert.equal(fetches, 1, 'las claves se cachean');
});
test('rechaza firma falsa, audiencia/emisor/vigencia incorrectos y algoritmos raros', async () => {
  const rej = t => assert.rejects(() => v.verify(t), e => e.status === 401);
  await rej(sign(good, other.privateKey));
  await rej(sign({ ...good, aud: 'otro' }));
  await rej(sign({ ...good, iss: 'https://evil.com' }));
  await rej(sign({ ...good, exp: now - 4000 }));
  await rej(sign(good, privateKey, 'desconocida'));
  await rej('a.b.c'); await rej('x');
  const none = b({ alg: 'none', kid: 'k1' }) + '.' + b(good) + '.';
  await rej(none);
});
