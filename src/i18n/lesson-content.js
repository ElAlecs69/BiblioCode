import {translateTexts,isTranslated,translationStatus} from './i18n.js';

// Claves que contienen respuestas, valores de corrección, notación o metadatos
// internos: jamás se envían al traductor para no alterar cómo se evalúa el ejercicio.
const PROTECTED_KEYS = new Set([
  'cases', 'a', 'answer', 'answers', 'correct', 'correctAnswer', 'correctAnswers',
  'expected', 'expectedAnswer', 'expectedValue', 'target', 'targetValue',
  't', 'type', 'id', 'key', 'deck', 'index', 'indices', 'orderIndex',
  'lessonId', 'courseId', 'unitId', 'sectionId', 'subjectId', 'exerciseId',
  '_lessonId', '_exerciseIndex', '_exerciseId', '_i18n', 'challengeKind', 'challengeLevel', 'challengeId',
  'challengeType', 'difficulty', 'prerequisites', 'misconceptionTarget', 'source',
  'formula', 'math', 'equation', 'latex', 'expression', 'code', 'regex',
  'pattern', 'tolerance', 'min', 'max', 'step', 'numericValue'
]);

function shouldTranslateString(key, value) {
  return typeof value === 'string' && value.trim().length > 0 &&
    !PROTECTED_KEYS.has(String(key ?? ''));
}

function collectVisibleStrings(value, path = [], fields = []) {
  if (typeof value === 'string') {
    const key = path.at(-1);
    if (shouldTranslateString(key, value)) fields.push({path, value});
    return fields;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectVisibleStrings(item, [...path, index], fields));
    return fields;
  }
  if (!value || typeof value !== 'object') return fields;
  for (const [key, child] of Object.entries(value)) {
    if (PROTECTED_KEYS.has(key)) continue;
    collectVisibleStrings(child, [...path, key], fields);
  }
  return fields;
}

function setPathCopy(root, path, value) {
  if (!path.length) return value;
  const [head, ...tail] = path;
  const copy = Array.isArray(root) ? [...root] : {...root};
  copy[head] = tail.length ? setPathCopy(root?.[head], tail, value) : value;
  return copy;
}

/**
 * Traduce recursivamente todo el texto visible del ejercicio (incluidos campos
 * futuros y subobjetos), pero nunca modifica respuestas, identificadores,
 * índices de orden, fórmulas ni valores usados por la corrección automática.
 * Se inyecta el traductor en pruebas para verificar el mapeo sin servidor remoto.
 */
export async function translateExerciseContent(exercise, translator = translateTexts) {
  if (!exercise || typeof exercise !== 'object') return exercise;
  const fields = collectVisibleStrings(exercise);
  if (!fields.length) return {...exercise, _i18n:{}};
  let translated;
  try { translated = await translator(fields.map(field => field.value)); }
  catch { translated = fields.map(field => field.value); }

  let result = Array.isArray(exercise) ? [...exercise] : {...exercise};
  const localizedFields = {};
  for (let i = 0; i < fields.length; i++) {
    const field = fields[i];
    const value = typeof translated?.[i] === 'string' && translated[i].trim()
      ? translated[i] : field.value;
    result = setPathCopy(result, field.path, value);
    localizedFields[field.path.join('.')] = value !== field.value;
    // Mantiene indicadores compatibles con los renderizadores existentes:
    // _i18n.o[0], _i18n.s[1], etc.
    if (field.path.length === 2 && typeof field.path[0] === 'string' && Number.isInteger(field.path[1])) {
      const [key, index] = field.path;
      const flags = localizedFields[key] || (localizedFields[key] = []);
      flags[index] = value !== field.value;
    }
  }
  result._i18n = localizedFields;
  return result;
}

/**
 * Traduce por adelantado (y deja en caché) todo el texto visible de una lista de ejercicios.
 * Se detiene si el servicio no responde, en vez de insistir en silencio. Devuelve {done,total,stopped}.
 */
export async function prefetchExerciseTranslations(exercises, {onProgress, chunk = 16, shouldStop = () => false} = {}) {
  const strings = [...new Set((exercises || []).flatMap(e => collectVisibleStrings(e).map(f => f.value)))]
    .filter(text => !isTranslated(text));
  const total = strings.length;
  let done = 0, failures = 0;
  for (let i = 0; i < total; i += chunk) {
    if (shouldStop()) return {done, total, stopped: 'cancelled'};
    const part = strings.slice(i, i + chunk);
    await translateTexts(part).catch(() => part);
    const ok = part.filter(isTranslated).length;
    done += ok;
    if (!ok) {
      if (++failures >= 2) return {done, total, stopped: translationStatus().unsupported ? 'unsupported' : 'unavailable'};
      await new Promise(r => setTimeout(r, 3000));
      i -= chunk; continue;
    }
    failures = 0;
    onProgress?.(done, total);
  }
  return {done, total, stopped: ''};
}

export {PROTECTED_KEYS};
