import test from 'node:test';
import assert from 'node:assert/strict';
const mem={};globalThis.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}};
globalThis.document??={documentElement:{lang:'es'},addEventListener(){},getElementById(){return null}};
globalThis.window??=globalThis;
const {st}=await import('./src/core/store.js');
const {course}=await import('./src/data/course.js');
const {lessons}=await import('./src/data/exercises.js');
const A=await import('./src/services/learning-analytics.js');

const ids=A.courseLessonIds(course).filter(id=>Array.isArray(lessons[id])&&lessons[id].length);
const answer=(lessonId,correct,attemptNo=1)=>A.recordAttempt({courseId:course.id,lessonId,exerciseId:lessonId+':0',correct,attemptNo,responseMs:4000});

test('sin actividad no hay puntos débiles',()=>{
  st.learning=undefined;
  assert.deepEqual(A.buildWeaknessPlan(course,lessons,5),[]);
});
test('un tema con errores al primer intento aparece primero y un tema perfecto no aparece',()=>{
  st.learning=undefined;
  const [bad,good]=[ids[0],ids[ids.length-1]];
  for(let i=0;i<6;i++)answer(bad,i%3===0);          // 2 de 6 al primer intento
  for(let i=0;i<6;i++)answer(good,true);            // 6 de 6
  const plan=A.buildWeaknessPlan(course,lessons,5);
  assert.ok(plan.length>=1);
  assert.ok(plan[0].lessonIds.includes(bad));
  assert.equal(plan[0].weakness,'errors');
  assert.ok(!plan.some(p=>p.lessonIds.includes(good)));
});
test('el set de práctica prioriza ejercicios fallados del tema débil',()=>{
  const plan=A.buildWeaknessPlan(course,lessons,5),set=A.buildLessonsPracticeSet(course,lessons,plan[0].lessonIds,5);
  assert.ok(set.length>0&&set.length<=5);
  assert.ok(plan[0].lessonIds.includes(set[0]._lessonId));
});
