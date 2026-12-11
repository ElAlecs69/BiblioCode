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
  integral: ['antiderivadas', 'integral-definida', 'area-con-signo']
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
  integral: 'confundir integral con signo con área geométrica total'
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
  if (/^(sn|mc)\d+$/.test(id) || /^real-(pesca|luna)$/.test(id) || id === 'boss-conteo') return 'counting';
  if (/^(fa|dv)\d+$/.test(id) || /^real-(granero|tablilla|hora)$/.test(id) || /^boss-(uruk|valor)$/.test(id)) return 'numeration';
  if (id === 'derivadas-1' || /^pe\d+$/.test(id) || id === 'real-rampa' || id === 'boss-newton') return 'slope';
  if (/^li\d+$/.test(id) || id === 'boss-limite') return 'limits';
  if (/^po\d+$/.test(id) || id === 'real-area' || id === 'boss-reglas') return 'rules';
  if (/^mo\d+$/.test(id) || id === 'boss-extremos') return 'motion';
  if (/^di\d+$/.test(id) || id === 'boss-leibniz') return 'differentials';
  if (/^ca\d+$/.test(id) || /^pr\d+$/.test(id) || id === 'real-bici' || id === 'boss-cadena') return 'chain';
  if (/^in\d+$/.test(id) || id === 'real-piscina' || id === 'boss-integral') return 'integral';
  return null;
}

function uniqueFour(correct, distractors) {
  const values = [correct, ...distractors].map(String);
  const unique = [...new Set(values)];
  let step = 1;
  while (unique.length < 4) unique.push(String(Number(correct) + 10 * step++));
  return unique.slice(0, 4);
}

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
