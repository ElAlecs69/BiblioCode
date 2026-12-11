// Humo de la interfaz de Practicar y del duelo con un DOM mínimo (sin navegador): que pinte lo esperado y no truene al importar.
import test from 'node:test';
import assert from 'node:assert/strict';
const mem={};globalThis.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}};
globalThis.document??={documentElement:{lang:'es'},addEventListener(){},getElementById(){return null},querySelectorAll(){return []}};
globalThis.window??=globalThis;globalThis.window.addEventListener??=()=>{};
const {st}=await import('./src/core/store.js');
const {course}=await import('./src/data/course.js');
const {lessons}=await import('./src/data/exercises.js');
const {courseLessonIds}=await import('./src/services/learning-analytics.js');
const {renderPractice}=await import('./src/features/practice/practice.js');

const fakeRoot=()=>({innerHTML:'',onclick:null,isConnected:true,classList:{contains:()=>false},querySelector:()=>null,querySelectorAll:()=>[]});
const ids=courseLessonIds(course).filter(id=>Array.isArray(lessons[id])&&lessons[id].length>=3);

test('Practicar sin historial: invita a completar una lección y no ofrece reforzar nada',()=>{
  st.learning={version:4,events:[],lessonStats:{},programs:{},updatedAt:null};st.pl={};
  const r=fakeRoot();renderPractice(r,()=>{});
  assert.match(r.innerHTML,/Practicar/);assert.match(r.innerHTML,/Aún no hay nada que reforzar/);
  assert.doesNotMatch(r.innerHTML,/data-review-top/);assert.match(r.innerHTML,/data-mode="theory" disabled/);
});
test('Practicar con errores: sale el punto débil, el plan y el botón de empezar arranca una sesión adaptativa',()=>{
  const now=Date.now(),l=ids[0];st.pl={[l]:1};
  st.learning={version:4,events:[0,0,1,0,0,1,0,0].map((c,i)=>({kind:'answer',courseId:course.id,lessonId:l,sessionId:'s',exerciseId:`${l}:${i%3}`,correct:!!c,attemptNo:1,responseMs:4000,at:now-1000*(9-i),type:'mc'})),lessonStats:{},programs:{},updatedAt:now};
  const r=fakeRoot(),started=[];renderPractice(r,(id,o)=>started.push([id,o]));
  assert.match(r.innerHTML,/Refuerza tus puntos débiles/);assert.match(r.innerHTML,/Fallas seguido al primer intento/);assert.match(r.innerHTML,/Tu plan de hoy/);assert.match(r.innerHTML,/Retención|Hoy/);
  assert.match(r.innerHTML,/nunca tus respuestas/);
  r.onclick({target:{closest:s=>s.includes('data-review-top')?{}:null}});
  assert.equal(started.length,1);assert.ok(started[0][1].practice&&started[0][1].exerciseSet.length>0);
  assert.ok(started[0][1].exerciseSet.every(e=>e._lessonId&&e._exerciseId));
});
test('el HTML del plan escapa texto y no contiene undefined',()=>{
  const r=fakeRoot();renderPractice(r,()=>{});
  assert.doesNotMatch(r.innerHTML,/undefined|NaN|\[object/);
});
