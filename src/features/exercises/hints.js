import {rustNonRevealingHint,rustHintDoesNotExposeExplanation} from '../../wasm/client-logic.js';
/**
 * Pistas pedagógicas progresivas: orientan el razonamiento, nunca sustituyen
 * el trabajo del estudiante ni revelan el resultado tras varios errores.
 * La explicación completa (exercise.why) solo se presenta después de acertar.
 */
const GENERIC = {
  mc: [
    'Identifica primero qué definición o regla relaciona los datos. Después compara cada opción con esa idea, sin elegir por parecido visual.',
    'Separa el enunciado en datos y objetivo. Comprueba qué operación o propiedad corresponde y descarta las opciones que no respeten esa estructura.'
  ],
  type: [
    'Antes de calcular, escribe qué representa cada variable y qué relación matemática las conecta. Todavía no sustituyas los valores.',
    'Escribe la regla general en símbolos, identifica cada término y revisa las unidades. Después desarrolla un solo paso y comprueba si tiene sentido.'
  ],
  order: [
    'Busca qué información debe estar disponible antes de poder realizar cada paso. Empieza por los datos iniciales y deja la conclusión para el final.',
    'Distingue entre planteamiento, transformación y comprobación. Ordena primero las operaciones que no dependen de resultados posteriores.'
  ],
  slide: [
    'Observa cómo se relaciona la variable que controlas con la magnitud que se muestra. Muévela poco a poco y busca el patrón.',
    'Compara dos posiciones cercanas y observa qué cambia y qué permanece. Usa esa relación para decidir hacia dónde mover el control.'
  ],
  default: [
    'Vuelve a identificar qué te pide el problema y qué información ya tienes. Elige una idea del tema antes de hacer operaciones.',
    'Divide el problema en pasos pequeños. Justifica el siguiente paso con una definición, propiedad o relación del contenido de esta lección.'
  ]
};

const normalize = value => String(value ?? '')
  .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

function directAnswer(exercise) {
  if (exercise?.t === 'mc' && Number.isInteger(exercise.a)) return exercise.o?.[exercise.a] === undefined ? [] : [exercise.o[exercise.a]];
  const candidates=[exercise?.a,exercise?.answer,exercise?.answers,exercise?.correctAnswer,exercise?.correctAnswers,exercise?.expected,exercise?.expectedAnswer,exercise?.expectedValue];
  const answers=[];
  for(const value of candidates){
    if(Array.isArray(value))answers.push(...value);
    else if(typeof value==='string'||typeof value==='number')answers.push(value);
  }
  if (exercise?.target !== undefined && exercise?.t === 'slide') answers.push(exercise.target);
  return [...new Set(answers.map(value=>String(value)))];
}

function answerTokenAppears(hint, answer) {
  const raw = String(answer ?? '').trim(), token = normalize(raw);
  if (!token) return false;
  // También protege resultados numéricos cortos (por ejemplo, 7 o 42).
  if (/^[+\-]?\d+(?:[.,]\d+)?$/.test(raw)) return hint.includes(token);
  // En escrituras ideográficas o silábicas (Han, kana, hangul), un carácter
  // puede ser una respuesta completa. En alfabeto latino, una letra aislada
  // suele ser una variable y produciría falsos positivos en una pista genérica.
  if ([...token].length === 1 && /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(token)) return hint.includes(token);
  return token.length >= 3 && hint.includes(token);
}

function isSafeAuthoredHint(exercise, hint) {
  const candidate = normalize(hint);
  if (!candidate || /respuestaes|resultadocorrecto|opcioncorrecta|solucionfinal/.test(candidate)) return false;
  const explanation = normalize(exercise?.why);
  if (explanation && (candidate === explanation || (explanation.length > 18 && candidate.includes(explanation)))) return false;
  return directAnswer(exercise).every(answer => !answerTokenAppears(candidate, answer));
}

/** Devuelve una pista segura. Nunca consulta `why` para construir su contenido. */
export function nonRevealingHint(exercise, failedAttempts = 1) {
  const fromRust=rustNonRevealingHint({exercise,failedAttempts});
  if(fromRust!==null)return fromRust;
  const level = failedAttempts >= 2 ? 1 : 0;
  // Solo se aceptan pistas específicas marcadas explícitamente como revisadas por un editor.
  const authored = exercise?.safeHintsReviewed === true && Array.isArray(exercise?.safeHints) ? exercise.safeHints : null;
  const authoredHint = authored?.[Math.min(level, authored.length - 1)];
  if (typeof authoredHint === 'string' && authoredHint.trim() && isSafeAuthoredHint(exercise, authoredHint)) {
    return authoredHint.trim();
  }
  return (GENERIC[exercise?.t] || GENERIC.default)[level];
}

export function hintDoesNotExposeExplanation(exercise, hint) {
  const fromRust=rustHintDoesNotExposeExplanation({exercise,hint});
  if(typeof fromRust==='boolean')return fromRust;
  const candidate = normalize(hint);
  const explanation = normalize(exercise?.why);
  return !!candidate && (!explanation || (candidate !== explanation && !candidate.includes(explanation))) &&
    directAnswer(exercise).every(answer => !answerTokenAppears(candidate, answer));
}
