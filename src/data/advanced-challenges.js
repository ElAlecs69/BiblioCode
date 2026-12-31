// Añade dos retos editoriales a cada banco de lección cargado:
// 1) profundidad/olimpiada, adaptado al nivel del contenido;
// 2) contraintuitivo, diseñado para detectar una intuición errónea frecuente.
// La calificación es determinista y local; no se envían respuestas a una IA.
import './engineering.js';
import './calculus.js';
import './bosses.js';
import {lessons} from './exercises.js';
import {norm} from '../services/validate.js';

const PREREQUISITES = {
  counting: ['conteo-basico', 'clasificacion-de-cantidades'],
  numeration: ['valor-posicional', 'sistema-sexagesimal'],
  slope: ['razon-de-cambio', 'pendiente'],
  limits: ['nocion-de-limite', 'potencias'],
  rules: ['derivadas', 'regla-del-producto'],
  motion: ['posicion', 'velocidad', 'aceleracion'],
  differentials: ['derivadas', 'aproximacion-lineal'],
  chain: ['funciones-compuestas', 'regla-de-la-cadena'],
  integral: ['antiderivadas', 'integral-definida', 'area-con-signo'],
  quotient: ['regla-del-producto', 'regla-de-la-cadena'],
  transc: ['regla-de-la-cadena', 'logaritmos', 'trigonometria'],
  shape: ['segunda-derivada', 'limites'],
  newtonm: ['derivadas', 'aproximacion-lineal'],
  integration: ['integral-definida', 'regla-de-la-cadena', 'regla-del-producto'],
  series: ['limites', 'sucesiones', 'derivadas-de-orden-superior'],
  multivar: ['derivadas', 'vectores'],
  logic: ['conectivos', 'tablas-de-verdad'],
  sets: ['conjuntos', 'logica-de-predicados'],
  induction: ['logica', 'sumas', 'recurrencias'],
  comb: ['regla-del-producto', 'factoriales'],
  divis: ['divisibilidad', 'factorizacion'],
  modular: ['divisibilidad', 'congruencias'],
  complex: ['algebra-de-binomios', 'trigonometria'],
  poly: ['factorizacion', 'ecuaciones-cuadraticas'],
  matrix: ['sistemas-lineales', 'determinantes-2x2']
};
const MISCONCEPTIONS = {
  counting: 'confundir tamaño o volumen con cantidad de objetos y contar parejas dos veces',
  numeration: 'interpretar las posiciones sexagesimales como concatenación decimal',
  slope: 'confundir pendiente porcentual con grados o promediar velocidades sin ponderar tiempos',
  limits: 'confundir el valor de la función en un punto con el límite',
  rules: 'confundir la derivada de un producto con el producto de las derivadas',
  motion: 'confundir aceleración cero con velocidad cero o reposo',
  differentials: 'confundir la segunda derivada con el cuadrado de la primera derivada',
  chain: 'olvidar multiplicar por la derivada de la función interior',
  integral: 'confundir integral con signo con área geométrica total',
  quotient: 'derivar numerador y denominador por separado',
  transc: 'olvidar la derivada interior o el uso de radianes',
  shape: 'aplicar L’Hôpital sin comprobar la indeterminación o confundir f″ = 0 con inflexión',
  newtonm: 'creer que la linealización o el método de Newton siempre funcionan lejos del punto',
  integration: 'olvidar cambiar los límites o confundir integral con área',
  series: 'creer que términos que tienden a 0 garantizan convergencia',
  multivar: 'confundir ∇f = 0 con mínimo',
  logic: 'confundir una implicación con su recíproca',
  sets: 'confundir ∅ con {∅} y cardinalidad infinita con tamaño finito',
  induction: 'verificar ejemplos en lugar de demostrar el paso inductivo',
  comb: 'confundir orden con selección y sumar donde se multiplica',
  divis: 'confundir divisibilidad con igualdad o con orden',
  modular: 'cancelar factores sin inverso',
  complex: 'tratar i como un número real ordenado',
  poly: 'confundir ausencia de raíces reales con ausencia de raíces',
  matrix: 'suponer que el producto de matrices conmuta'
};

const LABELS = {
  depth: {
    foundational: 'Reto de profundidad · pensamiento lógico',
    university: 'Reto de profundidad · olimpiada universitaria'
  },
  counter: 'Reto contraintuitivo · pon a prueba tu intuición'
};

function seedOf(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

function shuffledOptions(options, correctIndex, seed) {
  const rows = options.map((value, index) => ({value, index}));
  let state = seed || 1;
  for (let i = rows.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  return {options: rows.map(x => x.value), answer: rows.findIndex(x => x.index === correctIndex)};
}

function challengeMetadata(kind, family) {
  return {
    challengeType: kind === 'depth' ? 'olympiad' : 'counterintuitive',
    difficulty: kind === 'depth' && family !== 'counting' && family !== 'numeration' ? 4 : 3,
    prerequisites: PREREQUISITES[family],
    misconceptionTarget: MISCONCEPTIONS[family],
    source: 'BiblioCode · elaboración original'
  };
}

function labelFor(kind, family) {
  if (kind === 'counterintuitive') return LABELS.counter;
  return family === 'counting' || family === 'numeration' ? LABELS.depth.foundational : LABELS.depth.university;
}

function makeMC(id, kind, family, q, options, correct, why) {
  const shuffled = shuffledOptions(options, correct, seedOf(id + kind));
  return {
    t: 'mc', q, o: shuffled.options, a: shuffled.answer, why,
    challengeKind: kind,
    ...challengeMetadata(kind, family),
    challengeLevel: kind === 'depth' ? 'olympiad-adapted' : 'counterintuitive',
    challengeLabel: labelFor(kind, family),
    challengeId: `${id}:${kind}`
  };
}

function makeType(id, kind, family, q, answer, why) {
  return {
    t: 'type', q, a: (Array.isArray(answer) ? answer : [answer]).map(value => norm(String(value))),
    ph: 'Escribe solo el resultado', why,
    challengeKind: kind,
    ...challengeMetadata(kind, family),
    challengeLevel: kind === 'depth' ? 'olympiad-adapted' : 'counterintuitive',
    challengeLabel: labelFor(kind, family),
    challengeId: `${id}:${kind}`
  };
}

function familyOf(id) {
  if (/^(prog|boss-pr|code-pr)\d+$/.test(id)) return 'programming';
  if (/^(boss-)?fi\d+$/.test(id)) return 'physics';
  if (/^(boss-)?al\d+$/.test(id)) return 'linear';
  if (/^(boss-)?ga\d+$/.test(id)) return 'analytic';
  if (/^(sn|mc)\d+$/.test(id) || /^real-(pesca|luna)$/.test(id) || id === 'boss-conteo') return 'counting';
  if (/^(fa|dv)\d+$/.test(id) || /^real-(granero|tablilla|hora)$/.test(id) || /^boss-(uruk|valor)$/.test(id)) return 'numeration';
  if (id === 'derivadas-1' || /^pe\d+$/.test(id) || id === 'real-rampa' || id === 'boss-newton') return 'slope';
  if (/^li\d+$/.test(id) || id === 'boss-limite') return 'limits';
  if (/^po\d+$/.test(id) || id === 'real-area' || id === 'boss-reglas') return 'rules';
  if (/^mo\d+$/.test(id) || id === 'boss-extremos') return 'motion';
  if (/^di\d+$/.test(id) || id === 'boss-leibniz') return 'differentials';
  if (/^ca\d+$/.test(id) || /^pr\d+$/.test(id) || id === 'real-bici' || id === 'boss-cadena') return 'chain';
  if (/^in\d+$/.test(id) || id === 'real-piscina' || id === 'boss-integral') return 'integral';
  const X = [
    [/^(cq|ei|rr)\d+$|^real-escalera$|^boss-cociente$/, 'quotient'], [/^(te|tg)\d+$|^real-interes$|^boss-trascendentes$/, 'transc'],
    [/^(cv|lh)\d+$|^real-complejidad$|^boss-forma$/, 'shape'], [/^(la|nw)\d+$|^real-raiz$|^boss-linealizacion$/, 'newtonm'],
    [/^(su|ip|ap)\d+$|^boss-tecnicas$/, 'integration'], [/^(se|sr|ty)\d+$|^real-pelota$|^boss-series$/, 'series'],
    [/^(pa|gr|dg|ii)\d+$|^real-colina$|^boss-multivariable$/, 'multivar'], [/^(lp|cu|dm)\d+$|^real-circuito$|^boss-logica$/, 'logic'],
    [/^(cj|rl|fn|cd)\d+$|^real-hash$|^boss-conjuntos$/, 'sets'], [/^ind\d+$|^real-hanoi$|^boss-induccion$/, 'induction'],
    [/^(ct|bn|pg)\d+$|^real-password$|^boss-combinatoria$/, 'comb'], [/^(dz|eu|pm)\d+$|^boss-divisibilidad$/, 'divis'],
    [/^(cg|iv|rs)\d+$|^real-cifrado$|^boss-modular$/, 'modular'], [/^cx\d+$|^boss-complejos$/, 'complex'],
    [/^pl\d+$|^real-cuadrado$|^boss-polinomios$/, 'poly'], [/^mx\d+$|^boss-matrices$/, 'matrix'],
    [/^ps\d+$|^real-puente$|^boss-profesion$/, 'profession'], [/^et\d+$|^real-lanzamiento$|^boss-etica$/, 'ethics'],
    [/^me\d+$|^real-precio$|^boss-mercados$/, 'market'], [/^ma\d+$|^real-inflacion$|^boss-macro$/, 'macro'],
    [/^ie\d+$|^real-prestamo$|^boss-ingeco$/, 'finance'], [/^co\d+$|^real-balance$|^boss-contabilidad$/, 'accounting'],
    [/^pc\d+$|^real-ruta$|^boss-produccion$/, 'production'], [/^sx\d+$|^real-huella$|^boss-sostenible$/, 'sustain'],
    [/^ino\d+$|^real-runway$|^boss-innovacion$/, 'innovation'],
    [/^dr\d+$|^real-nomina$|^boss-derecho$/, 'law']
  ];
  for (const [re, fam] of X) if (re.test(id)) return fam;
  return null;
}

function uniqueFour(correct, distractors) {
  const values = [correct, ...distractors].map(String);
  const unique = [...new Set(values)];
  let step = 1;
  while (unique.length < 4) unique.push(String(Number(correct) + 10 * step++));
  return unique.slice(0, 4);
}


// Plantillas parametrizadas de las familias nuevas (Cálculo 8–14 y Álgebra Superior). Cada una fija value, options y answer.
const MC = (o, correct, value, why) => ({q: o.q, options: o.options, answer: o.options.indexOf(String(correct)), value, why});
const fill = (t, o) => { t.q = o.q; t.options = o.options; t.answer = o.options.indexOf(String(o.value)); t.value = o.value; t.why = o.why; };
const four = (c, d) => uniqueFour(c, d);
const powmod = (b, e, m) => { let r = 1; b %= m; while (e > 0) { if (e & 1) r = r * b % m; b = b * b % m; e >>= 1; } return r; };
const EXTRA = {
  quotient(seed, D, C) {
    const k = 2 + seed % 4, a = 2 + seed % 5;
    fill(D, {q: `Sea f(x)=x/(x+${k}). Calcula f′(0). Escribe la fracción.`, options: four(`1/${k}`, [`${k}`, `1/${k * k}`, `-1/${k}`]), value: `1/${k}`, why: `f′(x)=${k}/(x+${k})²; en x=0 resulta ${k}/${k * k}=1/${k}.`});
    fill(C, {q: `Sea f(x)=x²/x con x≠0. ¿Cuánto vale f′(${a})?`, options: four('1', [`${2 * a}`, '0', `${a}`]), value: 1, why: `f(x)=x, así que f′=1. Con el cociente: (2x·x−x²)/x²=1. Derivar numerador y denominador por separado daría ${2 * a}.`});
  },
  transc(seed, D, C) {
    const k = 2 + seed % 5;
    fill(D, {q: `Sea f(x)=ln(x^${k}) con x>0. Calcula f′(1).`, options: four(`${k}`, [`${k + 1}`, '1', `${k * k}`]), value: k, why: `ln(x^${k})=${k}·ln x, cuya derivada es ${k}/x; en x=1 vale ${k}.`});
    fill(C, {q: 'Con x en radianes, ¿cuánto vale la derivada de sin x en x = π?', options: ['-1', '1', '0', 'π'], value: -1, why: 'cos π = −1. Que sin π valga 0 no significa que su derivada valga 0.'});
  },
  shape(seed, D, C) {
    const k = 2 + seed % 6;
    fill(D, {q: `Calcula lím(x→0) (e^(${k}x) − 1)/x.`, options: four(`${k}`, ['1', '0', `${k * k}`]), value: k, why: `L’Hôpital: ${k}e^(${k}x)/1 → ${k}.`});
    fill(C, {q: '¿Cuántos puntos de inflexión tiene f(x)=x⁴?', options: ['0', '1', '2', '3'], value: 0, why: 'f″=12x² vale 0 en x=0 pero no cambia de signo: no hay inflexión (hay un mínimo).'});
  },
  newtonm(seed, D, C) {
    const a = 2 * (seed % 4) + 3, k = 2 + seed % 4;
    fill(D, {q: `Aplica un paso de Newton a f(x)=x²−${a} desde x₀=1. ¿Cuánto vale x₁?`, options: four((1 + a) / 2, [a, (a - 1) / 2, a + 1]), value: (1 + a) / 2, why: `x₁=1−(1−${a})/2=(1+${a})/2=${(1 + a) / 2}.`});
    fill(C, {q: `La linealización de f(x)=x² en a=${k} estima f(${k + 1}). ¿Cuánto se equivoca respecto al valor real?`, options: four('1', ['0', `${2 * k}`, `${k}`]), value: 1, why: `L(${k + 1})=${k * k}+${2 * k}=${k * k + 2 * k} y el real es ${(k + 1) ** 2}: la diferencia es 1 = (Δx)².`});
  },
  integration(seed, D, C) {
    const k = 1 + seed % 3, num = 2 ** (k + 1) - 1, den = k + 1;
    const v = `${num}/${den}`;
    fill(D, {q: `Calcula ∫₀¹ 2x(x²+1)^${k} dx.`, options: four(v, [`${num}`, `${2 ** k}/${den}`, `${num + 1}/${den}`]), value: v, why: `Con u=x²+1: ∫₁² u^${k} du=(2^${k + 1}−1)/${den}=${v}.`});
    fill(C, {q: '¿Cuánto vale ∫₀^{2π} |sin x| dx?', options: ['4', '0', '2', '8'], value: 4, why: 'Con valor absoluto no hay cancelación: son dos lóbulos de área 2 cada uno.'});
  },
  series(seed, D, C) {
    const k = 3 + seed % 3, v = `${k}/${k - 1}`;
    fill(D, {q: `Calcula Σ (1/${k})ⁿ desde n=0.`, options: four(v, [`${k - 1}/${k}`, `1/${k - 1}`, `${k}`]), value: v, why: `Geométrica con r=1/${k}: 1/(1−1/${k})=${v}.`});
    fill(C, {q: '¿A qué converge (1 + 1/n)ⁿ cuando n → ∞?', options: ['e', '1', '2', '∞'], value: 'e', why: 'Es una forma 1^∞, indeterminada: ni 1 ni ∞. Su límite es e ≈ 2,718.'});
  },
  multivar(seed, D, C) {
    const k = 1 + seed % 4, v = 1 + 3 * k * k;
    fill(D, {q: `Sea f(x,y)=x²y+y³. Calcula ∂f/∂y en (1, ${k}).`, options: four(v, [2 * k, 1 + k * k, 3 * k * k]), value: v, why: `∂f/∂y=x²+3y²=1+3·${k * k}=${v}.`});
    fill(C, {q: 'f(x,y)=x²−y² tiene ∇f=0 en el origen. ¿Qué tipo de punto es?', options: ['punto silla', 'mínimo', 'máximo', 'no hay punto crítico'], value: 'punto silla', why: 'Sube en x y baja en y: ∇f=0 no basta para asegurar un mínimo.'});
    if (C.value === 'punto silla') C.value = 'silla';
    C.answer = C.options.indexOf('punto silla');
  },
  logic(seed, D, C) {
    const n = 2 + seed % 2, v = 2 ** (2 ** n);
    fill(D, {q: `¿Cuántas funciones booleanas distintas existen de ${n} variables?`, options: four(v, [2 ** n, n * n, 2 * v]), value: v, why: `La tabla tiene ${2 ** n} filas y cada una puede valer 0 o 1: 2^${2 ** n}=${v}.`});
    fill(C, {q: '«Si 1 = 2, entonces la Luna es de queso.» Esta implicación es…', options: ['verdadera', 'falsa', 'indeterminada', 'no es una proposición'], value: 'verdadera', why: 'Con hipótesis falsa, la implicación es verdadera (vacuamente).'});
  },
  sets(seed, D, C) {
    const m = 2 + seed % 3, n = 2 + seed % 2, v = n ** m;
    fill(D, {q: `¿Cuántas funciones hay de un conjunto de ${m} elementos a uno de ${n} elementos?`, options: four(v, [m ** n === v ? v + 1 : m ** n, m * n, m + n]), value: v, why: `Cada uno de los ${m} elementos elige entre ${n} imágenes: ${n}^${m}=${v}.`});
    fill(C, {q: '¿Cuántos elementos tiene el conjunto {∅, {∅}}?', options: ['2', '1', '3', '0'], value: 2, why: 'Tiene dos elementos: ∅ y {∅}. Son objetos distintos.'});
  },
  induction(seed, D, C) {
    const n = 3 + seed % 5, v = n * (n + 1) * (2 * n + 1) / 6;
    fill(D, {q: `Calcula 1² + 2² + … + ${n}², usando la fórmula que se demuestra por inducción.`, options: four(v, [n * (n + 1) / 2, v + n, v - n]), value: v, why: `n(n+1)(2n+1)/6 con n=${n} da ${v}.`});
    fill(C, {q: 'n² + n + 41 es primo para n=0,1,2,… ¿Cuál es el primer n para el que no lo es?', options: ['40', '41', '39', '42'], value: 40, why: 'Para n=40 vale 1681=41². Muchos ejemplos no prueban nada sin el paso inductivo.'});
  },
  comb(seed, D, C) {
    const n = 4 + seed % 3, v = [1, 1, 2, 6, 24, 120, 720][n - 1];
    fill(D, {q: `¿De cuántas maneras se pueden sentar ${n} personas alrededor de una mesa redonda (rotaciones iguales)?`, options: four(v, [v * n, n * n, v + n]), value: v, why: `Se fija a una persona y se ordena al resto: ${n - 1}!=${v}.`});
    fill(C, {q: '¿Cuántas personas hacen falta para garantizar que dos cumplan años el mismo día (año de 366 días)?', options: ['367', '366', '183', '23'], value: 367, why: '23 basta para más de 50 % de probabilidad, pero la garantía exige 367 por el palomar.'});
  },
  divis(seed, D, C) {
    const P = [[6, 4], [6, 9], [8, 12], [10, 15], [9, 12]][seed % 5], g = (a, b) => b ? g(b, a % b) : a, v = 2 ** g(...P) - 1;
    fill(D, {q: `Calcula mcd(2^${P[0]} − 1, 2^${P[1]} − 1).`, options: four(v, [2 ** g(...P), v + 2, v * 2 + 1]), value: v, why: `mcd(2^a−1, 2^b−1)=2^mcd(a,b)−1; aquí mcd(${P[0]},${P[1]})=${g(...P)}, así que da ${v}.`});
    fill(C, {q: '¿Cuánto vale mcd(0, 7)?', options: ['7', '0', '1', 'no existe'], value: 7, why: 'Todo entero divide a 0, así que los divisores comunes son los de 7 y el mayor es 7.'});
  },
  modular(seed, D, C) {
    const e = 100 + seed % 50, v = powmod(3, e, 10);
    fill(D, {q: `¿Cuál es la última cifra de 3^${e}?`, options: four(v, [(v + 1) % 10, (v + 3) % 10, (v + 7) % 10]), value: v, why: `Las últimas cifras de 3ⁿ se repiten cada 4: 3, 9, 7, 1. Con exponente ${e}, queda ${v}.`});
    fill(C, {q: '¿Cuántos elementos de ℤ₆ = {0,…,5} tienen inverso multiplicativo?', options: ['2', '5', '3', '6'], value: 2, why: 'Solo 1 y 5 son coprimos con 6.'});
  },
  complex(seed, D, C) {
    const m = 1 + seed % 4, v = 2 ** m, e = 4 * (3 + seed % 20) + 2;
    fill(D, {q: `Calcula |(1 + i)^${2 * m}|.`, options: four(v, [2 * m, v * 2, v + 2]), value: v, why: `|1+i|=√2 y el módulo de una potencia es la potencia del módulo: (√2)^${2 * m}=${v}.`});
    fill(C, {q: `¿Cuánto vale i^${e}?`, options: ['-1', '1', 'i', '-i'], value: -1, why: `Las potencias de i se repiten cada 4; ${e} deja resto 2: i²=−1.`});
  },
  poly(seed, D, C) {
    const s = 3 + seed % 4, v = s * s - 4;
    fill(D, {q: `Las raíces r₁ y r₂ de x² − ${s}x + 2 cumplen r₁ + r₂ = ${s} y r₁r₂ = 2. ¿Cuánto vale r₁² + r₂²?`, options: four(v, [s * s, s * s - 2, s * s + 4]), value: v, why: `r₁²+r₂²=(r₁+r₂)²−2r₁r₂=${s * s}−4=${v}.`});
    fill(C, {q: '¿Cuántas raíces distintas tiene x² − 2x + 1?', options: ['1', '2', '0', '3'], value: 1, why: '(x−1)²: una raíz doble, que cuenta dos veces como multiplicidad pero es una sola raíz distinta.'});
  },
  matrix(seed, D, C) {
    const k = 2 + seed % 5, v = k * k - 2;
    fill(D, {q: `Calcula det [[${k}, 1], [2, ${k}]].`, options: four(v, [k * k + 2, 2 * k, k * k]), value: v, why: `${k}·${k}−1·2=${v}.`});
    fill(C, {q: 'Sean A=[[1,1],[0,1]] y B=[[1,0],[1,1]]. ¿Cuánto vale la entrada (1,1) de BA?', options: ['1', '2', '0', '3'], value: 1, why: 'BA=[[1,1],[1,2]] mientras AB=[[2,1],[1,1]]. El producto no conmuta.'});
  }
};

// Geometría Analítica (Unidad 4).
Object.assign(PREREQUISITES, { analytic: ['pitagoras', 'ecuaciones-lineales'] });
Object.assign(MISCONCEPTIONS, { analytic: 'leer una ecuación como si siempre viviera en el plano' });
Object.assign(EXTRA, {
  analytic(seed, D, C) {
    const k = 1 + seed % 5;
    fill(D, {q: `¿Cuál es la magnitud del vector (${3 * k}, ${4 * k})?`, options: four(5 * k, [7 * k, k, 25 * k]), value: 5 * k, why: `√(${9 * k * k} + ${16 * k * k}) = ${5 * k}.`});
    fill(C, {q: `En el espacio, ¿qué es la ecuación y = ${k}?`, options: ['Plano', 'Recta', 'Punto', 'Esfera'], value: 'Plano', why: 'x y z quedan libres, así que es un plano.'});
  }
});
// Física (Unidad 5).
Object.assign(PREREQUISITES, { physics: ['despejes', 'vectores'] });
Object.assign(MISCONCEPTIONS, { physics: 'creer que todo movimiento requiere una fuerza neta' });
Object.assign(EXTRA, {
  physics(seed, D, C) {
    const k = 2 + seed % 5;
    fill(D, {q: `¿Qué energía cinética (J) tiene un cuerpo de 2 kg a ${k} m/s?`, options: four(k * k, [2 * k, 4 * k * k, k * k + 1]), value: k * k, why: `½·2·${k}² = ${k * k}.`});
    fill(C, {q: 'En el punto más alto de un tiro vertical, ¿la aceleración (sin aire) es…?', options: ['La de la gravedad', 'Cero', 'Hacia arriba', 'Indefinida'], value: 'La de la gravedad', why: 'La velocidad es cero un instante, pero la gravedad sigue actuando.'});
  }
});
// Programación I (Unidad 6).
Object.assign(PREREQUISITES, { programming: ['aritmetica', 'logica'] });
Object.assign(MISCONCEPTIONS, { programming: 'leer el código como intención y no instrucción por instrucción' });
Object.assign(EXTRA, {
  programming(seed, D, C) {
    const k = 3 + seed % 5, v = k * (k - 1) / 2;
    fill(D, {q: `s = 0; para i de 0 a ${k - 1}: s += i. ¿Cuánto vale s?`, options: four(v, [v + k, v + 1, k]), value: v, why: `Se suman los enteros de 0 a ${k - 1}.`});
    fill(C, {q: 'Un ciclo «mientras x > 0» nunca cambia x = 5. ¿Termina?', options: ['No', 'Sí', 'Solo una vez', 'Depende del nombre'], value: 'No', why: 'La condición sigue siendo verdadera siempre.'});
  }
});
// Familias de la Unidad 3. Los valores de los retos contraintuitivos son palabras cortas para poder escribirse en los jefes.
Object.assign(PREREQUISITES, {
  profession: ['factor-de-seguridad', 'razones'], ethics: ['probabilidad-basica', 'codigos-de-etica'], market: ['ecuaciones-lineales', 'oferta-y-demanda'],
  macro: ['porcentajes', 'pib'], finance: ['porcentajes', 'potencias', 'interes-compuesto'], accounting: ['ecuacion-contable', 'porcentajes'],
  production: ['razones', 'grafos-de-tareas'], sustain: ['energia-y-potencia', 'porcentajes'], innovation: ['potencias', 'exponenciales'], law: ['porcentajes', 'jornada-y-salario']
});
Object.assign(MISCONCEPTIONS, {
  profession: 'creer que un factor de seguridad más alto siempre es mejor o que una solución técnica basta',
  ethics: 'confundir ausencia de fallas pasadas con baja probabilidad de falla', market: 'confundir movimientos a lo largo de la curva con desplazamientos de la curva',
  macro: 'confundir menor inflación con bajada de precios o sumar porcentajes sin componerlos', finance: 'comparar cantidades de dinero de fechas distintas sin descontar',
  accounting: 'confundir utilidad contable con flujo de efectivo', production: 'optimizar una etapa que no es el cuello de botella',
  sustain: 'creer que lo digital no tiene huella ambiental o ignorar el efecto rebote', law: 'confundir el nombre de un contrato con la realidad de la relación o el doble de la hora con el doble del día', innovation: 'confundir usuarios con clientes que pagan o invención con innovación'
});
Object.assign(EXTRA, {
  profession(seed, D, C) {
    const k = 2 + seed % 4, U = 10 * (1 + seed % 3), m = 1 + seed % 3;
    fill(D, {q: `Una pieza falla a ${k * U} kN y se usa con ${U} kN. ¿Cuál es su factor de seguridad?`, options: four(k, [k + 1, 2 * k, U]), value: k, why: `Factor = carga de falla / carga de uso = ${k * U}/${U} = ${k}.`});
    fill(C, {q: `Un diseño tiene factor de seguridad ${2 * m}. Si la carga real resulta el doble de la prevista, ¿cuál es el nuevo factor de seguridad?`, options: four(m, [2 * m, 4 * m, m + 5]), value: m, why: `La resistencia no cambia y la carga se duplica, así que el factor se reduce a la mitad: ${m}.`});
  },
  ethics(seed, D, C) {
    const p = 2 + seed % 4, v = p * 10;
    fill(D, {q: `Un sistema falla en ${p} % de las operaciones. En 1000 operaciones independientes, ¿cuántas fallas se esperan en promedio?`, options: four(v, [v / 2, 2 * v, p]), value: v, why: `Valor esperado = 1000 × ${p}/100 = ${v}.`});
    fill(C, {q: `Un sistema funcionó ${1000 * (1 + seed % 4)} veces sin fallar. ¿Eso demuestra que su probabilidad de falla es exactamente 0? Escribe sí o no.`, options: ['No', 'Sí', 'Solo si hubo más de 10 000 pruebas', 'Depende del lenguaje'], value: 'No', why: 'Sin fallas observadas solo se acota la probabilidad; no se demuestra que sea cero.'});
  },
  market(seed, D, C) {
    const p = 5 + seed % 6;
    fill(D, {q: `Qd = ${3 * p + 10} − 2P y Qs = 10 + P. ¿Cuál es el precio de equilibrio?`, options: four(p, [p + 3, p + 6, p + 9]), value: p, why: `${3 * p + 10} − 2P = 10 + P → 3P = ${3 * p} → P = ${p}.`});
    fill(C, {q: 'La demanda de un bien es inelástica. Si el vendedor sube el precio, su ingreso total, ¿aumenta o disminuye?', options: ['Aumenta', 'Disminuye', 'No cambia', 'Se anula'], value: 'Aumenta', why: 'Con |E| < 1 la cantidad cae proporcionalmente menos de lo que sube el precio.'});
  },
  macro(seed, D, C) {
    const k = 1 + seed % 5, C0 = 400 + 50 * k, X = 60 + k, v = C0 + 100 + 150 + X - 50;
    fill(D, {q: `Con C = ${C0}, I = 100, G = 150, X = ${X} y M = 50, ¿cuánto vale el PIB?`, options: four(v, [v + 50, C0 + 100 + 150, v - 100]), value: v, why: `${C0} + 100 + 150 + (${X} − 50) = ${v}.`});
    const w = 3 + seed % 5;
    fill(C, {q: `El salario sube ${w} % y los precios también ${w} %. El poder adquisitivo, ¿sube, baja o queda igual?`, options: ['Igual', 'Sube', 'Baja', 'Se duplica'], value: 'Igual', why: 'Salario y precios crecen en la misma proporción, así que la relación entre ambos no cambia.'});
  },
  finance(seed, D, C) {
    const r = 10 * (1 + seed % 3), v = 1000 * (1 + r / 100) ** 2, t = 8 + seed % 3;
    fill(D, {q: `Inviertes 1000 al ${r} % anual compuesto durante 2 años. ¿Cuánto tendrás?`, options: four(v, [1000 + 2 * 10 * r, v + 100, 1000 * (1 + 2 * r / 100) + 50]), value: v, why: `1000 × ${(1 + r / 100).toFixed(2).replace('.', ',')}² = ${v}.`});
    fill(C, {q: `Si puedes invertir al ${t} % anual, ¿qué conviene más: recibir 1000 hoy o 1050 dentro de un año? Escribe hoy o un año.`, options: ['Hoy', 'Un año', 'Es indiferente', 'Depende del banco'], value: 'Hoy', why: `El valor presente de 1050 al ${t} % es menor que 1000.`});
  },
  accounting(seed, D, C) {
    const p = 40 + 10 * (seed % 3), v = 6000 / (p - 20);
    fill(D, {q: `Costos fijos de 6000, precio de ${p} y costo variable de 20. ¿Cuál es el punto de equilibrio en unidades?`, options: four(v, [6000 / p, v + 100, v * 2]), value: v, why: `6000 / (${p} − 20) = ${v}.`});
    fill(C, {q: 'Una empresa vendió a crédito y todavía no cobra. ¿Puede tener utilidad contable positiva y efectivo cero por esa venta? Escribe sí o no.', options: ['Sí', 'No', 'Solo si paga impuestos', 'Nunca'], value: 'Sí', why: 'La utilidad contable registra la venta al realizarse; el efectivo entra cuando se cobra.'});
  },
  production(seed, D, C) {
    const v = 10 + 5 * (seed % 4);
    fill(D, {q: `Tres etapas procesan ${v + 10}, ${v} y ${v + 20} piezas por hora. ¿Cuántas piezas por hora produce el sistema?`, options: four(v, [v + 10, v + 20, 3 * v]), value: v, why: `Lo fija la etapa más lenta: ${v}.`});
    fill(C, {q: 'Aceleras 50 % una etapa que no es el cuello de botella. ¿Cambia la producción del sistema? Escribe sí o no.', options: ['No', 'Sí', 'Se duplica', 'Se reduce'], value: 'No', why: 'La producción está limitada por la etapa más lenta, que no cambió.'});
  },
  sustain(seed, D, C) {
    const w = 200 + 100 * (seed % 4), v = w / 100;
    fill(D, {q: `Un equipo de ${w} W funciona 10 horas. ¿Cuántos kWh consume?`, options: four(v, [w * 10, v * 10, v + 5]), value: v, why: `${w / 1000} kW × 10 h = ${v} kWh.`});
    fill(C, {q: 'Un equipo reduce su consumo 50 % pero se usa 4 veces más. ¿Cuántas veces el consumo total original queda?', options: ['2', '1', '4', '0'], value: 2, why: 'Efecto rebote: 0,5 × 4 = 2 veces el consumo original.'});
  },
  law(seed, D, C) {
    const s = 300 + 100 * (seed % 5), v = 15 * s;
    fill(D, {q: `Con salario diario de ${s}, ¿cuánto es el aguinaldo mínimo de 15 días?`, options: four(v, [10 * s, 30 * s, v + s]), value: v, why: `15 × ${s} = ${v}.`});
    fill(C, {q: 'Una persona factura honorarios, pero tiene horario fijo y jefe directo. ¿Puede existir relación laboral? Escribe sí o no.', options: ['Sí', 'No', 'Solo si hay contrato escrito', 'Nunca'], value: 'Sí', why: 'Con subordinación y salario, importa la realidad de la relación y no el nombre del contrato.'});
  },
  innovation(seed, D, C) {
    const y = 2 * (2 + seed % 4), v = 2 ** (y / 2), n = 100000 * (1 + seed % 4);
    fill(D, {q: `Si algo se duplica cada 2 años, ¿cuántas veces su valor original tendrá después de ${y} años?`, options: four(v, [y, 2 * y, v / 2]), value: v, why: `${y / 2} duplicaciones: 2^${y / 2} = ${v}.`});
    fill(C, {q: `Una app tiene ${n} usuarios y solo el 2 % paga 5 dólares al mes. ¿Cuál es su ingreso mensual en dólares?`, options: four(n / 10, [n * 5, n / 100, n / 2]), value: n / 10, why: `${n} × 0,02 × 5 = ${n / 10}. Usuarios no equivale a ingresos.`});
  }
});

function questionsFor(id, family) {
  const seed = seedOf(id);
  const v = seed % 5;
  const depth = {};
  const counter = {};

  if (family === 'counting') {
    // Conteo: razonamiento combinatorio pequeño y distinción entre tamaño y cantidad.
    const n = 3 + (seed % 4);
    const pairs = n * (n - 1) / 2;
    depth.q = `En un juego, ${n} exploradores se saludan una sola vez entre cada pareja. ¿Cuántos saludos distintos ocurren?`;
    depth.options = uniqueFour(pairs, [n * (n - 1), n - 1, n * n]);
    depth.answer = depth.options.indexOf(String(pairs));
    depth.value = pairs;
    depth.why = `Cada explorador puede saludar a ${n - 1} personas, pero así cada saludo se cuenta dos veces. Hay ${n}·(${n}-1)/2 = ${pairs} saludos.`;
    const big = 3 + (seed % 3), small = big + 1;
    counter.q = `El grupo A tiene ${big} bloques muy grandes. El grupo B tiene ${small} bloques pequeños. Sin pesarlos, ¿qué grupo tiene más bloques? Responde A o B.`;
    counter.options = [`El grupo A, porque sus bloques son mayores`, `El grupo B, porque tiene más piezas`, `Tienen la misma cantidad`, `No se puede contar por el tamaño`];
    counter.answer = 1;
    counter.value = 'B';
    counter.why = `El tamaño de cada bloque no cambia cuántos hay: el grupo A tiene ${big} y el B tiene ${small}. Se pregunta por cantidad de objetos, no por volumen.`;
  }

  if (family === 'numeration') {
    const groups = 2 + (seed % 4), units = 7 + (seed % 41), value = groups * 60 + units;
    depth.q = `En el sistema sexagesimal, ¿qué valor decimal representa ${groups};${units}? Interpreta el primer dígito como grupos de 60.`;
    depth.options = uniqueFour(value, [groups * 10 + units, groups + units, groups * 100 + units]);
    depth.answer = depth.options.indexOf(String(value));
    depth.value = value;
    depth.why = `${groups}×60 + ${units} = ${value}. La posición tiene peso 60; no se concatenan los dígitos como en base diez.`;
    const digit = 2 + (seed % 5), zeroValue = digit * 60;
    counter.q = `En esta notación posicional, ${digit};0 significa ${digit} grupos de 60 y cero unidades. ¿Vale ${digit}, ${digit}0 o ${zeroValue}?`;
    counter.options = [String(digit), String(digit * 10), String(zeroValue), String(digit + 60)];
    counter.answer = 2;
    counter.value = zeroValue;
    counter.why = `El cero ocupa la posición de unidades; no borra el peso de la primera posición. ${digit}×60 = ${zeroValue}.`;
  }

  if (family === 'slope') {
    const speed = 30 + (seed % 4) * 15, average = speed * 4 / 3;
    depth.q = `Un ciclista recorre la misma distancia de ida a ${speed} km/h y de vuelta al doble de rapidez. ¿Cuál es su rapidez media en todo el recorrido?`;
    depth.options = uniqueFour(average, [speed * 1.5, speed * 2, speed]);
    depth.answer = depth.options.indexOf(String(average));
    depth.value = average;
    depth.why = `Las distancias son iguales, no los tiempos. Si cada tramo mide d, el tiempo total es d/${speed}+d/${speed * 2}; la rapidez media resulta 4·${speed}/3 = ${average} km/h.`;
    const slope = seed % 2 ? 100 : 200;
    counter.q = `Una carretera tiene una pendiente del ${slope} %. ¿Qué ángulo forma aproximadamente con la horizontal?`;
    counter.options = slope === 100 ? ['90°: es vertical', '45°', '100°', '30°'] : ['45°', '90°', '63,4°', '200°'];
    counter.answer = slope === 100 ? 1 : 2;
    counter.value = slope === 100 ? 45 : ['63.4', '63,4'];
    counter.why = slope === 100
      ? 'Una pendiente del 100 % significa ascender una unidad por cada unidad horizontal: tan(θ)=1 y θ=45°, no 90°.'
      : 'Una pendiente del 200 % significa ascender dos unidades por cada unidad horizontal: tan(θ)=2 y θ≈63,4°, no 200°.';
  }

  if (family === 'limits') {
    const power = 3 + (seed % 7), limit = power;
    depth.q = `Sin expandir todo el binomio, calcula lim(h→0) [(1+h)^${power} − 1]/h.`;
    depth.options = uniqueFour(limit, [power + 1, 2 ** power, power - 1]);
    depth.answer = depth.options.indexOf(String(limit));
    depth.value = limit;
    depth.why = `Es el cociente incremental de f(x)=x^${power} en x=1; f′(1)=${power}. También se obtiene observando que el término lineal del binomio es ${power}h.`;
    const m = 3 + (seed % 4), b = 2 + (seed % 5), c = 2 + (seed % 3), near = m * c + b, at = near + 37;
    counter.q = `Sea f(x)=${m}x+${b} para x≠${c}, pero f(${c})=${at}. ¿Cuánto vale lim(x→${c}) f(x)?`;
    counter.options = [String(at), String(near), String(near + 1), 'No existe'];
    counter.answer = 1;
    counter.value = near;
    counter.why = `El valor aislado f(${c})=${at} no determina el límite. Al acercarse a ${c}, la expresión ${m}x+${b} se aproxima a ${near}.`;
  }

  if (family === 'rules') {
    const s = 1 + (seed % 3), gap = 2 + (seed % 4), other = s * s + gap, value = 2 * s * (s * s - other);
    depth.q = `Sea f(x)=(x²−${s * s})(x²−${other}). Sin expandir el producto, calcula f′(${s}).`;
    depth.options = uniqueFour(value, [-value, value / 2, 0]);
    depth.answer = depth.options.indexOf(String(value));
    depth.value = value;
    depth.why = `En x=${s}, el primer factor vale cero. Por la regla del producto queda 2x(x²−${other}); al sustituir x=${s}, resulta ${value}.`;
    const x = 2 + (seed % 5), result = 2 * x;
    counter.q = `Si f(x)=x·x, ¿cuánto vale f′(${x})? No confundas el producto de derivadas con la derivada del producto.`;
    counter.options = uniqueFour(result, [x, x * x, result + 2]);
    counter.answer = counter.options.indexOf(String(result));
    counter.value = result;
    counter.why = `x·x=x²; su derivada es 2x. En x=${x} vale ${result}, no 1 ni x².`;
  }

  if (family === 'motion') {
    const a = 1 + (seed % 3), b = a + 2 + (seed % 4);
    depth.q = `La velocidad de un móvil es v(t)=(t−${a})(t−${b}). ¿Cuál es el menor instante positivo en que se detiene momentáneamente?`;
    depth.options = [`t=${a}`, `t=${b}`, `t=${a + b}`, 'Nunca'];
    depth.answer = 0;
    depth.value = a;
    depth.why = `Se detiene instantáneamente cuando v(t)=0. Al igualar cada factor a cero, t=${a} o t=${b}. Eso no significa que permanezca detenido.`;
    const speed = 3 + (seed % 8);
    counter.q = `Un móvil tiene posición s(t)=${speed}t+2. Su aceleración es cero. ¿Está detenido?`;
    counter.options = ['Sí, aceleración cero significa reposo', `No: conserva velocidad constante de ${speed} m/s`, 'Sí, porque la posición no cambia', 'No se puede saber si la velocidad cambia'];
    counter.answer = 1;
    counter.value = speed;
    counter.why = `La aceleración es la derivada de la velocidad. Aceleración cero significa velocidad constante; aquí s′(t)=${speed} m/s, que no es cero.`;
  }

  if (family === 'differentials') {
    const delta = 0.04 * (1 + (seed % 3)), approx = (2 + delta / 4).toFixed(2);
    depth.q = `Usa la diferencial de y=√x en x=4 para aproximar √${(4 + delta).toFixed(2)}.`;
    depth.options = [approx, (2 + delta / 2).toFixed(2), (2 + delta).toFixed(2), 'No se puede aproximar'];
    depth.answer = 0;
    depth.value = [approx, approx.replace('.', ',')];
    depth.why = `dy≈f′(4)·dx=(1/4)·${delta.toFixed(2)}=${(delta / 4).toFixed(2)}. Por tanto, la aproximación lineal es ${approx}. Es una aproximación, no el valor exacto.`;
    const p = 2 + (seed % 3), x = 2, second = p * (p - 1) * x ** (p - 2), firstSquared = (p * x ** (p - 1)) ** 2;
    counter.q = `Si y=x^${p}, ¿cuánto vale d²y/dx² en x=${x}? No confundas la segunda derivada con (dy/dx)².`;
    counter.options = uniqueFour(second, [firstSquared, p * x ** (p - 1), second + 1]);
    counter.answer = 0;
    counter.value = second;
    counter.why = `La segunda derivada es y″=${p}·${p - 1}·x^${p - 2}; en x=${x} vale ${second}. En cambio, (y′)² vale ${firstSquared}.`;
  }

  if (family === 'chain') {
    const n = 2 + (seed % 4), c = 1 + (seed % 3), result = 2 * n * (1 + c) ** (n - 1);
    depth.q = `Sea f(x)=(x²+${c})^${n}. Calcula f′(1) aplicando la regla de la cadena.`;
    depth.options = uniqueFour(result, [result / 2, result + 1, result * 2]);
    depth.answer = depth.options.indexOf(String(result));
    depth.value = result;
    depth.why = `f′(x)=${n}(x²+${c})^${n - 1}·2x. En x=1: ${n}·${1 + c}^${n - 1}·2=${result}.`;
    const a = 2 + (seed % 5), value = 2 * a;
    counter.q = `Sea g(x)=(${a}x+1)². ¿Cuánto vale g′(0)? Recuerda derivar también la función interior.`;
    counter.options = uniqueFour(value, [a, 2, value + 2]);
    counter.answer = counter.options.indexOf(String(value));
    counter.value = value;
    counter.why = `g′(x)=2(${a}x+1)·${a}; en x=0 resulta 2·1·${a}=${value}. Omitir la derivada interior daría un resultado incorrecto.`;
  }

  if (family === 'integral') {
    const m = 1 + (seed % 6), area = 8 + 2 * m;
    depth.q = `Calcula ∫₀² (3x²+${m}x) dx.`;
    depth.options = uniqueFour(area, [area - 2, area + 2, 2 * area]);
    depth.answer = depth.options.indexOf(String(area));
    depth.value = area;
    depth.why = `Una primitiva es x³+(${m}/2)x². Evaluando de 0 a 2: 8+2·${m}=${area}.`;
    const radius = seed % 2 ? 2 : 3, geometric = radius ** 4 / 2;
    counter.q = `La curva y=x³ es impar. En [−${radius}, ${radius}], ¿cuál es el área geométrica entre la curva y el eje x?`;
    counter.options = ['0', String(geometric), String(geometric / 2), String(geometric * 2)];
    counter.answer = 1;
    counter.value = geometric;
    counter.why = `La integral con signo es cero por simetría, pero el área geométrica suma los dos lóbulos: 2∫₀^${radius}x³dx=${geometric}.`;
  }

  if (EXTRA[family]) EXTRA[family](seed, depth, counter);

  if (id.startsWith('boss-')) {
    // Los jefes ya usan respuesta abierta; reciben la misma solución correcta.
    return [
      makeType(id, 'depth', family, depth.q, depth.value, depth.why),
      makeType(id, 'counterintuitive', family, counter.q, counter.value, counter.why)
    ];
  }
  return [
    makeMC(id, 'depth', family, depth.q, depth.options, depth.answer, depth.why),
    makeMC(id, 'counterintuitive', family, counter.q, counter.options, counter.answer, counter.why)
  ];
}

Object.assign(PREREQUISITES, { linear: ['ecuaciones-lineales', 'vectores'] });
Object.assign(MISCONCEPTIONS, { linear: 'creer que las matrices siempre conmutan o que (A+B)² se expande como con números' });
EXTRA.linear = (seed, D, C) => {
  const k = seed % 5 + 2;
  Object.assign(D, { q: `A es 3×3 y det A = ${k}. ¿Cuánto vale det(2A)?`, options: [`${8 * k}`, `${2 * k}`, `${6 * k}`, `${4 * k}`], answer: `${8 * k}`, value: `${8 * k}`, why: 'Cada una de las 3 filas aporta un factor 2.' });
  Object.assign(C, { q: `Una matriz 2×2 no nula N cumple N² = 0. ¿Cuál es la traza de N + ${k}I?`, options: [`${2 * k}`, `${k}`, '0', `${k * k + 1}`], answer: `${2 * k}`, value: `${2 * k}`, why: 'N no es cero, pero su traza sí: sus valores propios son 0.' });
};

const keys = Object.keys(lessons);
for (const id of keys) {
  const family = familyOf(id);
  if (!family) throw new Error(`No hay retos avanzados definidos para el banco de lección: ${id}`);
  const bank = lessons[id];
  if (!Array.isArray(bank)) throw new Error(`Banco de ejercicios inválido: ${id}`);
  // Idempotencia: evita duplicar los retos si el módulo se importa desde varias rutas.
  if (bank.some(exercise => exercise.challengeKind)) continue;
  const generated = questionsFor(id, family);
  bank.push(...generated);
}

export const advancedChallengeCoverage = {
  banks: keys.length,
  depth: keys.length,
  counterintuitive: keys.length,
  total: keys.length * 2
};
