// Normalización de respuestas implementada en Rust/WASM.
import {gradeExercise as gradeExerciseWasm, normalizeAnswer} from '../wasm/client-logic.js';

export const norm = normalizeAnswer;
export function gradeExercise(exercise,value){
  if(exercise?.t==='type'&&typeof value!=='string')throw new TypeError('Expected a string to normalize');
  return gradeExerciseWasm({exercise,value});
}
