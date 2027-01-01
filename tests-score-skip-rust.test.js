import test from 'node:test';
import assert from 'node:assert/strict';

const storage=new Map();
globalThis.localStorage??={
  getItem:key=>storage.get(key)??null,
  setItem:(key,value)=>storage.set(key,String(value)),
  removeItem:key=>storage.delete(key)
};
globalThis.document??={dispatchEvent(){}};
globalThis.CustomEvent??=class CustomEvent {
  constructor(type,options){this.type=type;this.detail=options?.detail}
};
globalThis.window??=globalThis;

const {st}=await import('./src/core/store.js');
const {LESSON_SCORE,FIRST_LEVEL,STEP,cost,levelOf,addScore}=await import('./src/features/score/score.js');
const {pick}=await import('./src/features/test/skip.js');
const {sectionSkipPlan}=await import('./src/wasm/client-logic.js');

test('Rust calculates score thresholds, levels, and score increments',()=>{
  const previous=structuredClone(st.sc);
  try{
    assert.equal(LESSON_SCORE,10);
    assert.equal(FIRST_LEVEL,50);
    assert.equal(STEP,10);
    assert.equal(cost(1),50);
    assert.deepEqual(levelOf(49),{score:49,lvl:1,into:49,need:50,pct:98});
    assert.deepEqual(levelOf(50),{score:50,lvl:2,into:0,need:60,pct:0});
    assert.equal(levelOf(-2).score,-2);
    assert.equal(levelOf(-2).lvl,1);
    assert.equal(levelOf(4294967297).score,1);

    st.sc.__rust_test=49;
    assert.deepEqual(addScore('__rust_test'),{before:1,after:2});
    assert.equal(st.sc.__rust_test,59);
  }finally{
    st.sc=previous;
  }
});

test('Rust quiz picker returns only distinct question IDs within the requested size',()=>{
  const questions=[
    {q:'same',id:1},
    {q:'same',id:2},
    {q:'other',id:3},
    {q:'third',id:4}
  ];
  const chosen=pick(questions,2);
  assert.equal(chosen.length,2);
  assert.equal(new Set(chosen.map(item=>item.q)).size,2);
});

test('Rust balances section-skip questions across pools and computes the error allowance',()=>{
  const plan=sectionSkipPlan([
    [{q:'a1'},{q:'a2'},{q:'shared'}],
    [{q:'b1'},{q:'shared'},{q:'b2'}],
    [{q:'c1'},{q:'c2'}]
  ],0);
  assert.equal(plan.N,7);
  assert.equal(plan.list.length,7);
  assert.equal(new Set(plan.list.map(item=>item.q)).size,7);
  assert.equal(plan.maxWrong,1);
});
