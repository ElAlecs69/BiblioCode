const wasmUrl = new URL('./client_logic.wasm', import.meta.url);

async function wasmBytes() {
  if (typeof process !== 'undefined' && process.versions?.node) {
    const {readFile} = await import('node:fs/promises');
    return readFile(wasmUrl);
  }
  const response = await fetch(wasmUrl);
  if (!response.ok) throw new Error(`No se pudo cargar client_logic.wasm: HTTP ${response.status}`);
  return response.arrayBuffer();
}

const {instance} = await WebAssembly.instantiate(await wasmBytes(), {});
const {
  memory,
  alloc,
  dealloc,
  normalize,
  bkt_update,
  next_half_life,
  recall_at,
  days_until_recall,
  lesson_models_json,
  build_topics_json,
  summarize_json,
  compose_session_json,
  apply_learning_event_json,
  rebuild_learning_rollups_json,
  lesson_statistics_json,
  grade_exercise_json,
  course_reports_json,
  build_practice_plan_json,
  build_weakness_plan_json,
  rank_exercises_json,
} = instance.exports;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function normalizeAnswer(value) {
  if (typeof value !== 'string') throw new TypeError('Expected a string to normalize');
  const input = encoder.encode(value);
  const inputPointer = alloc(input.length);
  new Uint8Array(memory.buffer, inputPointer, input.length).set(input);

  const packed = normalize(inputPointer, input.length);
  dealloc(inputPointer, input.length);

  const outputPointer = Number(packed & 0xffff_ffffn);
  const outputLength = Number(packed >> 32n);
  const output = new Uint8Array(memory.buffer, outputPointer, outputLength).slice();
  dealloc(outputPointer, outputLength);
  return decoder.decode(output);
}

export function bktUpdate(p, correct, guess, learn, slip) {
  return bkt_update(p, correct ? 1 : 0, guess, learn, slip);
}

export function nextHalfLife(h, n, ok, gapDays) {
  return next_half_life(h, n, ok, gapDays);
}

export function recallAt(h, days) {
  return recall_at(h, days);
}

export function daysUntilRecall(h, target) {
  return days_until_recall(h, target);
}

export function lessonModels(events, courseId, now) {
  return callJson(lesson_models_json, {events, courseId, now});
}

export function buildTopics(course, bank, events, now) {
  return callJson(build_topics_json, {course, bank, events, now});
}

export function summarize(course, bank, events, now) {
  return callJson(summarize_json, {course, bank, events, now});
}

export function composeSession(input) {
  return callJson(compose_session_json, input);
}

export function applyLearningEvent(input) {
  return callJson(apply_learning_event_json, input);
}

export function rebuildLearningRollups(input) {
  return callJson(rebuild_learning_rollups_json, input);
}

export function lessonStatistics(input) {
  return callJson(lesson_statistics_json, input);
}

export function gradeExercise(input) {
  return callJson(grade_exercise_json, input);
}

export function courseReports(input) {
  return callJson(course_reports_json, input);
}

export function buildPracticePlan(input) {
  return callJson(build_practice_plan_json, input);
}

export function buildWeaknessPlan(input) {
  return callJson(build_weakness_plan_json, input);
}

export function rankExercises(input) {
  return callJson(rank_exercises_json, input);
}

function callJson(fn, value) {
  const input = encoder.encode(JSON.stringify(value));
  const inputPointer = alloc(input.length);
  new Uint8Array(memory.buffer, inputPointer, input.length).set(input);

  let packed;
  try {
    packed = fn(inputPointer, input.length);
  } finally {
    dealloc(inputPointer, input.length);
  }

  const outputPointer = Number(packed & 0xffff_ffffn);
  const outputLength = Number(packed >> 32n);
  let output;
  try {
    output = new Uint8Array(memory.buffer, outputPointer, outputLength).slice();
  } finally {
    dealloc(outputPointer, outputLength);
  }
  return JSON.parse(decoder.decode(output));
}
