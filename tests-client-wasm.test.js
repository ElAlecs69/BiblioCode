import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeExercise,norm} from './src/services/validate.js';

test('answer normalization is provided by the Rust WebAssembly module', () => {
  assert.equal(norm(' 3 · X² + 1.0 '), '3x^2+10');
  assert.equal(norm('A\tB\nX³+Y⁴'), 'abx^3+y^4');
  assert.equal(norm('\u0085A\u0085'), '\u0085a\u0085');
  assert.equal(norm(''), '');
  assert.equal(norm('X '.repeat(80_000)), 'x'.repeat(80_000));
});

test('exercise grading for choice, text, order, and graph answers runs in Rust/WASM',()=>{
  assert.equal(gradeExercise({t:'mc',a:2},2),true);
  assert.equal(gradeExercise({t:'mc',a:2},'2'),false);
  assert.equal(gradeExercise({t:'type',a:['x^2+10']},' X² + 1.0 '),true);
  assert.equal(gradeExercise({t:'type',a:['correct']},'wrong'),false);
  assert.throws(()=>gradeExercise({t:'type',a:['x']},42),TypeError);
  assert.equal(gradeExercise({t:'order'},[0,1,2]),true);
  assert.equal(gradeExercise({t:'order'},[0,2]),false);
  assert.equal(gradeExercise({t:'slide',target:3},3.009),true);
  assert.equal(gradeExercise({t:'slide',target:3},3.011),false);
});
