import test from 'node:test';
import assert from 'node:assert/strict';

// Entorno mínimo de navegador: solo lo que usa i18n.js al traducir textos sueltos (sin DOM).
const store = new Map();
globalThis.localStorage = {getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k)};
globalThis.document = {documentElement: {lang: 'es', dir: 'ltr'}, body: null, head: null};
globalThis.window = globalThis;
globalThis.dispatchEvent ??= () => true;
globalThis.navigator ??= {language: 'es'};
globalThis.MutationObserver = class { observe() {} disconnect() {} };
globalThis.document.documentElement = Object.assign(globalThis.document.documentElement, {});
globalThis.document.body = null;

const {applyLanguage, translateTexts, isTranslated} = await import('./src/i18n/i18n.js');

const fakeRoot = {nodeType: 1, hasAttribute: () => false, closest: () => null};
globalThis.Node = {ELEMENT_NODE: 1, TEXT_NODE: 3};
globalThis.NodeFilter = {SHOW_ALL: -1};
document.createTreeWalker = () => ({nextNode: () => null});
const texts = Array.from({length: 20}, (_, i) => `Texto de prueba número ${i}`);
let calls = 0, failFrom = 3, failStatus = 500;
globalThis.fetch = async (url, init) => {
  calls++;
  if (calls >= failFrom) return {ok: false, status: failStatus, json: async () => ({})};
  const body = JSON.parse(init.body);
  return {ok: true, status: 200, json: async () => ({translations: body.texts.map(t => `[zh] ${t}`)})};
};

test('los lotes ya traducidos se conservan aunque un lote posterior falle', async () => {
  applyLanguage('zh', {endpoint: '/api/translation', persist: false, root: fakeRoot});
  await translateTexts(texts);
  // 20 textos = lotes de 8, 8 y 4; el tercero falla (500). Los 16 primeros deben quedar en caché.
  assert.equal(texts.slice(0, 16).every(isTranslated), true);
  assert.equal(texts.slice(16).some(isTranslated), false);
  assert.equal(calls, 3);
});

test('al reintentar solo se piden los textos que faltaban', async () => {
  applyLanguage('zh', {endpoint: '/api/translation', persist: false, root: fakeRoot}); // reinicia el retroceso por fallo
  calls = 0; failFrom = 99;
  const out = await translateTexts(texts);
  assert.equal(calls, 1);
  assert.equal(out[19], '[zh] Texto de prueba número 19');
  assert.equal(out[0], '[zh] Texto de prueba número 0');
  assert.equal(texts.every(isTranslated), true);
});

test('un 503 (modelo cargando) avisa con loading=true y reintenta pronto', async () => {
  applyLanguage('zh', {endpoint: '/api/translation', persist: false, root: fakeRoot});
  calls = 0; failFrom = 1; failStatus = 503;
  const events = [];
  globalThis.addEventListener ??= () => {};
  const original = globalThis.dispatchEvent;
  globalThis.dispatchEvent = e => { events.push(e); return true; };
  await translateTexts(['Una frase totalmente nueva']);
  globalThis.dispatchEvent = original;
  const ev = events.find(e => e.type === 'i18n:translationerror');
  assert.ok(ev);
  assert.equal(ev.detail.loading, true);
  assert.equal(ev.detail.unsupported, false);
});
