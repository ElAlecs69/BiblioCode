import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const config = read('./src/config.js'), settings = read('./src/features/settings/settings.js'), readme = read('./README.md');

test('la traducción ya no se ejecuta en local: no queda pila Docker/MADLAD', () => {
  assert.equal(existsSync(new URL('./translation-service/app.py', import.meta.url)), false);
  assert.equal(existsSync(new URL('./translation-service/Dockerfile', import.meta.url)), false);
  assert.doesNotMatch(settings, /docker compose|MADLAD/i);
  assert.doesNotMatch(readme, /docker compose -f translation-service|nginx-local\.conf/);
});
test('el frontend usa el endpoint relativo del servidor de BiblioCode', () => {
  assert.match(config, /baseUrl:\s*'\/api\/translation'/);
  assert.match(settings, /\/healthz/);
  assert.match(settings, /\/languages/);
});
test('el servidor expone el contrato que usa el cliente (healthz, languages, translate)', () => {
  const routes = read('./server/src/routes/index.js');
  for (const p of ['/api/translation/healthz', '/api/translation/languages', '/api/translation/translate']) assert.ok(routes.includes(p), p);
});
