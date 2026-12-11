import test from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN, startTestServer, client } from './helpers.js';
import { QuotaError } from '../src/translation/providers.js';
import { resolveLang } from '../src/translation/langs.js';

const opts = { skip: !ADMIN && 'define TEST_DATABASE_URL' };
test('idiomas: lista de Google, alias y no admitidos', () => {
  assert.equal(resolveLang('default', 'fr', 'fra').code, 'fr');
  assert.equal(resolveLang('default', 'zh', 'zho').google, 'zh-CN');
  assert.equal(resolveLang('default', 'ceb', 'ceb').name, 'Cebuano');
  assert.equal(resolveLang('default', 'alu', 'alu'), null);
  assert.equal(resolveLang('default', 'es', 'spa'), null, 'el origen no se traduce a sí mismo');
  assert.ok(resolveLang('all', 'alu', 'alu'));
});

test('traducción: caché compartida, cupo agotado → siguiente proveedor, 422 y 429', opts, async () => {
  let calls = { a: 0, b: 0 }, aMode = 'ok';
  const A = { name: 'a', async translate(texts, lang) { calls.a++; if (aMode === 'quota') throw new QuotaError('cupo', 0); return texts.map(t => `[${lang.code}] ${t}`); } };
  const B = { name: 'b', async translate(texts, lang) { calls.b++; return texts.map(t => `(b:${lang.code}) ${t}`); } };
  const S = await startTestServer({ translationProviders: [A, B] });
  try {
    const c = client(S.base), tr = body => c.post('/api/translation/translate', body);
    assert.equal((await c.get('/api/translation/healthz')).body.status, 'ready');
    const r1 = await tr({ texts: ['Hola', 'Adiós', 'Hola'], target: 'fr', target3: 'fra' });
    assert.deepEqual(r1.body.translations, ['[fr] Hola', '[fr] Adiós', '[fr] Hola']); assert.equal(calls.a, 1);
    // segunda petición: todo sale de la caché (ni memoria ni proveedor)
    await tr({ texts: ['Hola'], target: 'fr' }); assert.equal(calls.a, 1);
    // reiniciando la memoria sigue saliendo de PostgreSQL
    const t2 = (await import('../src/translation/service.js')).createTranslator({ db: S.db, cfg: S.cfg, providers: [A, B] });
    assert.equal((await t2.translate({ texts: ['Adiós'], target: 'fr' })).translations[0], '[fr] Adiós'); assert.equal(calls.a, 1);
    // A agota su cupo: se usa B y A queda en pausa (no se vuelve a llamar)
    aMode = 'quota';
    assert.equal((await tr({ texts: ['Nuevo'], target: 'de' })).body.translations[0], '(b:de) Nuevo');
    const before = calls.a; await tr({ texts: ['Otro'], target: 'de' }); assert.equal(calls.a, before);
    assert.equal((await tr({ texts: ['x'], target: 'alu' })).status, 422);
    assert.equal((await tr({ texts: [], target: 'fr' })).status, 400);
    assert.equal((await tr({ texts: ['x'.repeat(2000)], target: 'fr' })).status, 413);
    assert.equal((await tr({ texts: Array(9).fill('a'), target: 'fr' })).status, 400);
    assert.equal((await c.get('/api/translation/languages')).body.codes.includes('fr'), true);
  } finally { await S.close(); }

  // Todos los proveedores sin cupo → 429 con Retry-After (el cliente espera en vez de insistir)
  const Q = { name: 'q', async translate() { throw new QuotaError('cupo', 120); } };
  const S2 = await startTestServer({ translationProviders: [Q] });
  try {
    const r = await client(S2.base).post('/api/translation/translate', { texts: ['Hola'], target: 'it' });
    assert.equal(r.status, 429); assert.equal(r.body.error.code, 'translation_quota'); assert.ok(Number(r.headers.get('retry-after')) >= 120);
  } finally { await S2.close(); }
  const S3 = await startTestServer({ translationProviders: [] });
  try {
    const c = client(S3.base);
    assert.equal((await c.get('/api/translation/healthz')).body.status, 'error');
    assert.equal((await c.post('/api/translation/translate', { texts: ['Hola'], target: 'it' })).status, 503);
  } finally { await S3.close(); }
});
