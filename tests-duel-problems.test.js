// Duelos 1vs1: analizador de expresiones y generadores de problemas por programa (sin red, sin base de datos).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parse, evaluate, evalNumber, preview, isAntiderivative, sameFunction, ExprError } from './src/duel/expr.js';
import { PROGRAMS, DUEL_COURSES, DUEL_TIERS, makeProblem, publicView, quadrature, duelCatalog, isDuelCourse } from './src/duel/problems.js';

const err = s => { try { parse(s); return null; } catch (e) { return e instanceof ExprError ? e.code : 'other'; } };

test('expr: sintaxis habitual, multiplicación implícita y superíndices', () => {
  assert.equal(evaluate(parse('3x^2+2x'), 2), 16);
  assert.equal(evaluate(parse('2(x+1)'), 3), 8);
  assert.equal(evaluate(parse('x²+x³'), 2), 12);
  assert.equal(evaluate(parse('xe^x'), 1), Math.E);
  assert.equal(evaluate(parse('-x^-2'), 2), -0.25);
  assert.equal(evaluate(parse('2^3^2'), 0), 512, '^ es asociativa por la derecha');
  assert.ok(Math.abs(evaluate(parse('sen(x)'), 1) - Math.sin(1)) < 1e-12, 'sen = sin');
  assert.equal(evalNumber('1/2'), .5);
  assert.ok(Math.abs(evalNumber('(e-1)/2') - 0.8591409142295225) < 1e-12);
  assert.equal(evalNumber('2,5'), 2.5);
});
test('expr: entradas inválidas dan errores claros y nunca ejecutan código', () => {
  assert.equal(err('sinx'), 'fn_parens');
  assert.equal(err('((x)'), 'unbalanced');
  assert.equal(err('x)'), 'unbalanced');
  assert.equal(err('x+'), 'incomplete');
  assert.equal(err('3y'), 'unknown_symbol');
  assert.notEqual(err('alert(1)'), null);   // «a»,«l»… no son símbolos válidos
  assert.notEqual(err('process.exit()'), null);
  assert.equal(err('x'.repeat(201)), 'too_long');
  assert.equal(err('('.repeat(60) + 'x' + ')'.repeat(60)), 'too_deep');
  assert.equal(err(''), 'empty');
  assert.equal(err('1;2'), 'bad_char');
  assert.throws(() => evalNumber('x+1'), /sin x/);
});
test('expr: vista previa «interpretado como»', () => {
  assert.equal(preview('3x^2+2x').text, '3·x² + 2·x');
  assert.equal(preview('1/2x').text, '1/2·x');
  assert.equal(preview('').ok, false);
  assert.equal(preview('x^').ok, false);
});
test('expr: antiderivada = derivada igual al integrando, con cualquier constante', () => {
  const f = parse('3x^2+2x');
  assert.ok(isAntiderivative(parse('x^3+x^2'), f));
  assert.ok(isAntiderivative(parse('x^3+x^2+C'), f));
  assert.ok(isAntiderivative(parse('x^3+x^2-17'), f));
  assert.ok(!isAntiderivative(parse('x^3+x'), f));
  assert.ok(!isAntiderivative(f, f), 'repetir el integrando no es integrar');
  assert.ok(sameFunction(parse('(x+1)^2'), parse('x^2+2x+1')));
  assert.ok(!sameFunction(parse('ln(x-5)'), parse('ln(x-5)')), 'fuera de dominio (NaN) no se puede verificar → no cuenta');
});

for (const courseId of DUEL_COURSES) for (const tier of DUEL_TIERS) {
  test(`problemas ${courseId} nivel ${tier}: la solución propia pasa y las respuestas falsas no`, () => {
    const kinds = new Set();
    for (let seed = 1; seed <= 150; seed++) for (let i = 0; i < 5; i++) {
      const p = makeProblem(courseId, tier, 'semilla' + seed, i);
      kinds.add(p.prompt.replace(/[0-9]+/g, '#'));
      assert.ok(p.prompt && p.timeLimitSec > 0);
      assert.equal(p.check(p.solution).ok, true, `${p.prompt} → ${p.solution}`);
      assert.equal(p.check('').ok, false);
      assert.equal(p.check('(((').ok, false);
      if (p.kind === 'expr' && p.f) {                      // antiderivadas
        assert.equal(p.check(p.f).ok, false, 'el integrando no es la respuesta: ' + p.prompt);
        assert.equal(p.check(p.solution + '+x').ok, false);
        assert.equal(p.check(p.solution + '+C').ok, true);
      } else if (p.kind === 'expr') {                      // derivadas: el objetivo es de verdad g'
        assert.equal(p.check(p.g).ok, false, 'g no es g\': ' + p.prompt);
        const g = parse(p.g), t = parse(p.solution);
        for (const x of [0.4, 1.1, 2.2]) { const h = 1e-6; const num = (evaluate(g, x + h) - evaluate(g, x - h)) / (2 * h), ref = evaluate(t, x); assert.ok(Math.abs(num - ref) <= 1e-4 * Math.max(1, Math.abs(ref)), p.prompt); }
      } else if (p.quad) {                                  // integrales definidas: el valor de verdad
        assert.ok(Math.abs(quadrature(p.quad.f, p.quad.a, p.quad.b) - Number(p.solution)) < 1e-6, p.prompt);
        assert.equal(p.check(String(Number(p.solution) + 1)).ok, false);
      }
      if (p.kind === 'number') assert.equal(p.check(String(Number(p.solution) + 1)).ok, false);
    }
    assert.ok(kinds.size >= PROGRAMS[courseId].gens[tier].length, 'hay variedad de problemas');
  });
}
test('determinismo: mismo duelo → mismos problemas; otra semilla → otros', () => {
  const a = makeProblem('ingenieria-computacion', 2, 'abc', 1), b = makeProblem('ingenieria-computacion', 2, 'abc', 1);
  assert.equal(a.prompt, b.prompt);
  const prompts = new Set(Array.from({ length: 30 }, (_, k) => makeProblem('ingenieria-computacion', 2, 'seed' + k, 0).prompt));
  assert.ok(prompts.size > 10);
});
test('en un duelo no se repite el tipo de problema antes de agotar los tipos del nivel', () => {
  const kinds = i => makeProblem('ingenieria-computacion', 1, 'dueloX', i).prompt.replace(/[0-9]/g, '#').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, '^');
  assert.equal(new Set([0, 1, 2].map(kinds)).size, 3);
});
test('lo que ve el navegador nunca incluye la solución', () => {
  const v = publicView(makeProblem('ingenieria-computacion', 3, 's', 0));
  assert.deepEqual(Object.keys(v).sort(), ['hint', 'id', 'index', 'kind', 'prompt', 'timeLimitSec']);
  assert.ok(!JSON.stringify(v).includes('solution'));
});
test('catálogo y validación de programas', () => {
  assert.ok(isDuelCourse('preescolar') && !isDuelCourse('derecho') && !isDuelCourse('__proto__'));
  assert.equal(duelCatalog().length, DUEL_COURSES.length);
  assert.throws(() => makeProblem('derecho', 1, 's', 0));
});
test('respuestas habituales de estudiantes se aceptan', () => {
  const p = { f: '3x^2+2x' }; const c = makeProblem('ingenieria-computacion', 1, 'zz', 0);   // existe
  assert.ok(c);
  const anti = parse(p.f);
  for (const ok of ['x^3 + x^2', 'x³+x²+C', 'x^3+x^2+c', 'x*x*x+x*x', 'x^2(x+1)']) assert.ok(isAntiderivative(parse(ok), anti), ok);
});
