// Problemas de duelo 1vs1 según el PROGRAMA de estudios (como las competencias de cálculo del MIT: mismo problema, gana quien lo resuelve primero).
// Cada programa registra generadores por nivel (tier 1-3). Un problema se deriva SOLO de (programa, nivel, semilla, número de ronda),
// así que el servidor lo regenera cuando hace falta y nunca tiene que guardar ni mandar la solución al navegador.
//
// Para añadir un programa nuevo (p. ej. Primaria): agrega una entrada a PROGRAMS con sus generadores y descríbela en README («Duelos»).
// Un generador recibe un generador de azar `r` y devuelve { prompt, hint, kind, ... } (ver comentarios de cada kind).
import { parse, evaluate, evalNumber, isAntiderivative, sameFunction, ExprError } from './expr.js';

// ───────────── azar con semilla (xmur3 + mulberry32) ─────────────
export function rng(seed) {
  let h = 1779033703 ^ String(seed).length;
  for (const c of String(seed)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = (Math.imul(h ^ (h >>> 16), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const shuffle = (r, arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ───────────── formato de texto ─────────────
const SUPS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = n => [...String(n)].map(d => SUPS[+d]).join('');
const mono = (c, n) => { const k = Math.abs(c) === 1 && n !== 0 ? '' : String(Math.abs(c)); return n === 0 ? String(Math.abs(c)) : n === 1 ? k + 'x' : k + 'x' + sup(n); };
const poly = terms => terms.filter(([c]) => c !== 0).map(([c, n], i) => (i === 0 ? (c < 0 ? '−' : '') : c < 0 ? ' − ' : ' + ') + mono(c, n)).join('') || '0';

// ───────────── comprobadores ─────────────
const fail = e => ({ ok: false, invalid: e instanceof ExprError ? e.message : 'No entendí esa respuesta.' });
// «expr»: la respuesta es una función de x; es correcta si coincide con `target` (derivadas) o si su derivada es `f` (antiderivadas).
const checkAnti = f => text => { try { return { ok: isAntiderivative(parse(text), f) }; } catch (e) { return fail(e); } };
const checkSame = t => text => { try { return { ok: sameFunction(parse(text), t) }; } catch (e) { return fail(e); } };
// «number»: valor numérico con tolerancia pequeña (acepta 1/3 y 0.333, pero no 0.33).
const checkNumber = v => text => {
  try { const u = evalNumber(text); return { ok: Math.abs(u - v) <= Math.max(6e-4, 5e-4 * Math.abs(v)) }; } catch (e) { return fail(e); }
};
const checkInt = v => text => {
  try { const u = evalNumber(text); return { ok: Math.abs(u - v) < 1e-9 }; } catch (e) { return fail(e); }
};

const HINT_EXPR = 'Escribe con ^ para potencias, por ejemplo x^3/3 + x. Usa paréntesis: sin(x), e^(2x), ln(x).';
const HINT_NUM = 'Escribe un número (puedes usar fracciones como 3/4 o e-1). Con decimales, al menos 3.';
const HINT_INT = 'Escribe solo el número.';
const anti = (prompt, f, solution) => ({ prompt, hint: HINT_EXPR + ' La constante C es opcional.', kind: 'expr', f, solution, check: checkAnti(parse(f)) });
const deriv = (prompt, g, target) => ({ prompt, hint: HINT_EXPR, kind: 'expr', g, solution: target, check: checkSame(parse(target)) });
const num = (prompt, value, quad) => ({ prompt, hint: HINT_NUM, kind: 'number', solution: String(value), quad, check: checkNumber(value) });

// ───────────── Cálculo (Ingeniería en Computación) ─────────────
const CALC = {
  1: [
    // ∫ (a·xⁿ + b·xᵐ + c) dx con coeficientes que dan antiderivadas «limpias»
    r => { const n = ri(r, 2, 4), m = ri(r, 1, n - 1), k = ri(r, 1, 3), j = ri(r, 1, 3), c = ri(r, 1, 6), a = k * (n + 1), b = j * (m + 1);
      return anti(`∫ (${poly([[a, n], [b, m], [c, 0]])}) dx`, `${a}x^${n}+${b}x^${m}+${c}`, `${k}x^${n + 1}+${j}x^${m + 1}+${c}x`); },
    // d/dx de un polinomio
    r => { const n = ri(r, 3, 5), a = ri(r, 1, 4), m = ri(r, 2, n - 1), b = ri(r, 1, 5), c = ri(r, 2, 9);
      return deriv(`d/dx (${poly([[a, n], [-b, m], [c, 1]])})`, `${a}x^${n}-${b}x^${m}+${c}x`, `${a * n}x^${n - 1}-${b * m}x^${m - 1}+${c}`); },
    // integral definida de un monomio desde 0
    r => { const n = ri(r, 1, 3), j = ri(r, 1, 4), up = ri(r, 1, 3), a = j * (n + 1);
      return num(`∫₀${sup(up)} ${a === 1 ? '' : a}x${n === 1 ? '' : sup(n)} dx`, j * up ** (n + 1), { f: `${a}x^${n}`, a: 0, b: up }); },
  ],
  2: [
    r => { const a = ri(r, 1, 5), b = ri(r, 1, 5);
      return anti(`∫ (${a === 1 ? '' : a}sen x + ${b === 1 ? '' : b}cos x) dx`, `${a}sin(x)+${b}cos(x)`, `-${a}cos(x)+${b}sin(x)`); },
    r => { const k = ri(r, 1, 6), j = ri(r, 1, 4);
      return anti(`∫ (${k === 1 ? '' : k}eˣ + ${2 * j}x) dx`, `${k}e^x+${2 * j}x`, `${k}e^x+${j}x^2`); },
    r => { const a = ri(r, 1, 6), b = ri(r, 1, 7);
      return anti(`∫ (${a}/x + ${b}) dx   (x > 0)`, `${a}/x+${b}`, `${a}ln(x)+${b}x`); },
    r => { const k = ri(r, 2, 6), w = pick(r, ['sin', 'cos', 'exp']);
      return w === 'sin' ? deriv(`d/dx sen(${k}x)`, `sin(${k}x)`, `${k}cos(${k}x)`)
        : w === 'cos' ? deriv(`d/dx cos(${k}x)`, `cos(${k}x)`, `-${k}sin(${k}x)`)
        : deriv(`d/dx e^(${k}x)`, `e^(${k}x)`, `${k}e^(${k}x)`); },
    r => { const n = ri(r, 2, 4), w = pick(r, ['e', 'sin']);
      return w === 'e' ? deriv(`d/dx (x${sup(n)}·eˣ)`, `x^${n}e^x`, `${n}x^${n - 1}e^x+x^${n}e^x`)
        : deriv(`d/dx (x${sup(n)}·sen x)`, `x^${n}sin(x)`, `${n}x^${n - 1}sin(x)+x^${n}cos(x)`); },
    r => { const a = ri(r, 1, 5), w = ri(r, 0, 2);
      return w === 0 ? num(`∫₀^π ${a === 1 ? '' : a}sen x dx`, 2 * a, { f: `${a}sin(x)`, a: 0, b: Math.PI })
        : w === 1 ? num(`∫₀^(π/2) ${a === 1 ? '' : a}cos x dx`, a, { f: `${a}cos(x)`, a: 0, b: Math.PI / 2 })
        : num(`∫₁^e ${a}/x dx`, a, { f: `${a}/x`, a: 1, b: Math.E }); },
  ],
  3: [
    // sustitución: la derivada de lo de adentro está afuera
    r => { const a = ri(r, 1, 4), w = pick(r, [0, 1]);
      return w === 0 ? anti(`∫ ${2 * a}x·cos(x²) dx`, `${2 * a}x cos(x^2)`, `${a}sin(x^2)`)
        : anti(`∫ ${3 * a}x²·e^(x³) dx`, `${3 * a}x^2 e^(x^3)`, `${a}e^(x^3)`); },
    r => { const j = ri(r, 1, 4), c = ri(r, 1, 5);
      return anti(`∫ ${2 * j}x/(x² + ${c}) dx`, `${2 * j}x/(x^2+${c})`, `${j}ln(x^2+${c})`); },
    // integración por partes
    r => { const k = ri(r, 1, 3), w = ri(r, 0, 3), K = k === 1 ? '' : k;
      return w === 0 ? anti(`∫ ${K}x·eˣ dx`, `${k}x e^x`, `${k}(x-1)e^x`)
        : w === 1 ? anti(`∫ ${K}x·sen x dx`, `${k}x sin(x)`, `${k}(sin(x)-x cos(x))`)
        : w === 2 ? anti(`∫ ${K}x·cos x dx`, `${k}x cos(x)`, `${k}(cos(x)+x sin(x))`)
        : anti(`∫ ${K}ln x dx   (x > 0)`, `${k}ln(x)`, `${k}(x ln(x)-x)`); },
    r => { const n = ri(r, 2, 4), w = ri(r, 0, 1);
      return w === 0 ? num(`∫₀¹ 2x·(x² + 1)${sup(n)} dx`, (2 ** (n + 1) - 1) / (n + 1), { f: `2x(x^2+1)^${n}`, a: 0, b: 1 })
        : num('∫₀¹ 2x·e^(x²) dx', Math.E - 1, { f: '2x e^(x^2)', a: 0, b: 1 }); },
  ],
};

// ───────────── Preescolar (conteo y sentido numérico) ─────────────
const EMO = ['🍎', '⭐', '🐟', '🎈', '🐞', '🍪'];
const intProb = (prompt, v) => ({ prompt, hint: HINT_INT, kind: 'number', solution: String(v), check: checkInt(v) });
const PRE = {
  1: [
    r => { const n = ri(r, 3, 9), e = pick(r, EMO); return intProb(`¿Cuántos hay?  ${e.repeat(n)}`, n); },
    r => { const a = ri(r, 1, 5), b = ri(r, 1, 5); return intProb(`${a} + ${b} = ?`, a + b); },
  ],
  2: [
    r => { const a = ri(r, 6, 12), b = ri(r, 4, 9); return intProb(`${a} + ${b} = ?`, a + b); },
    r => { const a = ri(r, 8, 20), b = ri(r, 1, a - 1); return intProb(`${a} − ${b} = ?`, a - b); },
    r => { const a = ri(r, 1, 6), b = ri(r, 1, 6), c = ri(r, 1, 6); return intProb(`${a} + ${b} + ${c} = ?`, a + b + c); },
  ],
  3: [
    r => { const a = ri(r, 3, 9), t = ri(r, a + 2, 20); return intProb(`${a} + ? = ${t}`, t - a); },
    r => { const a = ri(r, 10, 40), b = ri(r, 10, 40); return intProb(`¿Cuál es mayor, ${a} o ${a === b ? b + 1 : b}?`, Math.max(a, a === b ? b + 1 : b)); },
    r => { const a = ri(r, 2, 9), b = ri(r, 2, 9); return intProb(`${a} grupos de ${b}  (${a} × ${b} = ?)`, a * b); },
  ],
};

export const PROGRAMS = {
  'ingenieria-computacion': { name: 'Cálculo (Ingeniería en Computación)', badge: '∫', gens: CALC, seconds: { 1: 75, 2: 120, 3: 180 }, labels: { 1: 'Básico: polinomios', 2: 'Medio: trigonometría, exponenciales y regla del producto', 3: 'Avanzado: sustitución y por partes' } },
  preescolar: { name: 'Conteo (Preescolar)', badge: '🧸', gens: PRE, seconds: { 1: 20, 2: 25, 3: 30 }, labels: { 1: 'Básico: contar y sumar hasta 10', 2: 'Medio: sumar y restar hasta 20', 3: 'Avanzado: faltantes, comparar y grupos' } },
};
export const DUEL_COURSES = Object.keys(PROGRAMS);
export const DUEL_TIERS = [1, 2, 3];
export const isDuelCourse = id => Object.prototype.hasOwnProperty.call(PROGRAMS, id);
export const duelCatalog = () => DUEL_COURSES.map(id => ({ id, name: PROGRAMS[id].name, badge: PROGRAMS[id].badge, tiers: DUEL_TIERS.map(t => ({ tier: t, label: PROGRAMS[id].labels[t], seconds: PROGRAMS[id].seconds[t] })) }));

// Problema número `index` (0-based) de un duelo. Determinista: mismos argumentos → mismo problema, en cliente y servidor.
export function makeProblem(courseId, tier, seed, index) {
  const prog = PROGRAMS[courseId]; if (!prog) throw new Error('programa sin duelos: ' + courseId);
  const pool = prog.gens[tier]; if (!pool) throw new Error('nivel no válido: ' + tier);
  const order = shuffle(rng(`${seed}|${courseId}|${tier}`), pool.map((_, i) => i));          // orden de tipos barajado por duelo; no se repite un tipo hasta agotar la lista
  const p = pool[order[index % pool.length]](rng(`${seed}|${courseId}|${tier}|${index}`));
  return { id: `${courseId}:${tier}:${index}`, index, timeLimitSec: prog.seconds[tier], ...p };
}
// Lo único que ve el navegador: nunca la solución, el integrando ni el comprobador.
export const publicView = p => ({ id: p.id, index: p.index, prompt: p.prompt, hint: p.hint, kind: p.kind, timeLimitSec: p.timeLimitSec });

// ───────────── utilidades de verificación (solo pruebas) ─────────────
export function quadrature(fSrc, a, b, n = 2000) {   // Simpson: comprueba que el «valor» de una integral definida coincide con la integral de verdad
  const f = parse(fSrc), h = (b - a) / n; let s = evaluate(f, a) + evaluate(f, b);
  for (let i = 1; i < n; i++) s += evaluate(f, a + i * h) * (i % 2 ? 4 : 2);
  return s * h / 3;
}
