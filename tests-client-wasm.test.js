import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeExercise,norm} from './src/services/validate.js';
import {courseOutline,arrangeExercises,selectAdaptiveExercise,rolloverState,migrateXpHistory,dailyChallengeIds,initializeLocalState} from './src/wasm/client-logic.js';
import {normalizeOutput,matchesOutput} from './src/services/languages.js';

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

test('code-output normalization and prompt-aware matching run in Rust/WASM',()=>{
  assert.equal(normalizeOutput(' \uFEFFHola  \r\nmundo\t\n'),'Hola\nmundo');
  assert.equal(normalizeOutput(null),'');
  assert.equal(normalizeOutput(undefined),'');
  assert.equal(matchesOutput(' 42 \r\n','42'),true);
  assert.equal(matchesOutput('Ingresa un número: 42\n','42'),true);
  assert.equal(matchesOutput('¿Cuánto? 42','42'),true);
  assert.equal(matchesOutput('El resultado es 42','42'),false);
  assert.equal(matchesOutput('prompt: ',''),false);
});

test('course outline extraction and practice ordering run in Rust/WASM',()=>{
  const outline=courseOutline({name:'Math',units:[{id:'u1',n:1,title:'Unit',nodes:[
    {id:'node',title:'Topic',lessons:['a','b']},{kind:'boss',lessonId:'boss'},{lessonId:'a'}
  ]}]});
  assert.deepEqual(outline.lessonIds,['a','b']);
  assert.equal(outline.locations[0].title,'Topic · Lección 1 de 2');
  assert.deepEqual(arrangeExercises([
    {_lessonId:'a',_risk:.9,_why:'risk',id:'a1'},
    {_lessonId:'a',_risk:.8,_why:'risk',id:'a2'},
    {_lessonId:'b',_risk:.6,_why:'risk',id:'b1'},
    {_lessonId:'c',_risk:.2,_why:'risk',id:'c1'}
  ]).map(x=>x.id),['c1','a1','b1','a2']);
});

test('adaptive exercise selection runs in Rust and only draws randomness when a replacement exists',()=>{
  let draws=0;
  const input={
    session:[{t:'mc',q:'current'}],
    exercises:[
      {t:'mc',q:'current',challengeId:'duplicate'},
      {t:'mc',q:'choice'},
      {t:'type',q:'written'},
      {t:'code',q:'program'}
    ],
    slot:0,
    level:2
  };
  assert.equal(selectAdaptiveExercise(input,()=>{draws++;return 0}),2);
  assert.equal(draws,1);
  assert.equal(selectAdaptiveExercise({...input,level:1,exercises:[{t:'type',q:'written'}]},()=>{draws++;return 0}),null);
  assert.equal(draws,1);
});

test('daily, weekly, and monthly local progress rollover runs in Rust/WASM',()=>{
  const result=rolloverState({
    state:{bs:4,s:7,dt:'old',last:'last',prot:3,wid:'old-week',mc:{m:'2026-11',n:8,goal:30,done:true}},
    today:'today',week:'new-week',month:'2026-12',daysInMonth:31,gapDays:4,maxHp:5
  });
  assert.equal(result.changed,true);
  assert.equal(result.patch.bs,7);
  assert.equal('s' in result.patch,false);
  assert.equal(result.patch.prot,0);
  assert.deepEqual(result.patch.dc,{});
  assert.deepEqual(result.patch.dq,{done:{},got:{}});
  assert.deepEqual(result.patch.mc,{m:'2026-12',n:0,goal:31,done:0});
  assert.deepEqual(result.medals['2026-11'],{n:8,goal:30,done:1});
});

test('local XP history migration runs in Rust/WASM',()=>{
  const result=migrateXpHistory({
    state:{xt:12,xh:{'2026-01-01':4,'2026-12-30':0,'2026-12-31':7}},
    today:'2026-12-30',
    cutoff:'2026-01-02'
  });
  assert.deepEqual(result,{history:{'2026-12-30':12,'2026-12-31':7},changed:true});
});

test('local state defaults and saved JSON migration run in Rust/WASM',()=>{
  const defaults=initializeLocalState(null,1234);
  assert.equal(defaults.xp,0);
  assert.equal(defaults.learning.version,4);
  assert.equal(defaults.since,1234);

  const restored=initializeLocalState(JSON.stringify({
    xp:42,c:{les:3},since:9876,custom:true
  }),1234);
  assert.equal(restored.xp,42);
  assert.deepEqual(restored.c,{les:3});
  assert.equal(restored.since,9876);
  assert.equal(restored.custom,true);

  const warnings=[];
  const originalWarn=console.warn;
  console.warn=(...args)=>warnings.push(args);
  try{
    const invalid=initializeLocalState('{',1234);
    assert.equal(invalid.xp,0);
    assert.equal(invalid.since,1234);
    assert.equal(warnings.length,1);
  }finally{
    console.warn=originalWarn;
  }
});

test('XP and gem rewards update local counters in Rust/WASM',async()=>{
  const {addGems,addXp,dkey,monthKey,pass,st}=await import('./src/core/store.js');
  const previous={xp:st.xp,wk:st.wk,xt:st.xt,xh:{...st.xh},g:st.g,gem:st.c.gem,bp:st.bp};
  const key=dkey();
  const xpBefore=st.xp||0,wkBefore=st.wk||0,xtBefore=st.xt||0;
  const historyBefore=st.xh[key]||0,gemsBefore=st.g||0,counterBefore=st.c.gem||0;
  try{
    addXp(7);
    assert.equal(st.xp,xpBefore+7);
    assert.equal(st.wk,wkBefore+7);
    assert.equal(st.xt,xtBefore+7);
    assert.equal(st.xh[key],historyBefore+7);
    addGems(3);
    assert.equal(st.g,gemsBefore+3);
    assert.equal(st.c.gem,counterBefore+3);
    st.xp=123;
    st.bp={m:'2000-01',base:0,prem:1,got:{old:1}};
    const active=pass();
    assert.equal(active.m,monthKey());
    assert.equal(active.base,123);
    assert.equal(active.prem,0);
    assert.deepEqual(active.got,{});
    active.prem=1;
    assert.equal(pass(),active);
    assert.equal(pass().prem,1);
  }finally{
    st.xp=previous.xp;st.wk=previous.wk;st.xt=previous.xt;st.xh=previous.xh;st.g=previous.g;
    st.bp=previous.bp;
    if(previous.gem===undefined)delete st.c.gem;
    else st.c.gem=previous.gem;
  }
});

test('daily quest selection preserves the legacy date-seeded rotation in Rust/WASM',()=>{
  const slots=[
    ['xp','time','les','ok','ft','ai','prac','order','slide','typed'],
    ['xp','time','combo','les','perf','ok','ft','ai','prac','fast','chain','order','slide','typed'],
    ['xp','time','combo','les','perf','ok','ft','ai','fast','chain','order','slide','typed']
  ];
  assert.deepEqual(dailyChallengeIds('2026-12-31',slots),['xp','prac','time']);
  assert.deepEqual(dailyChallengeIds('2027-01-01',slots),['slide','ai','chain']);
});

test('daily challenge selection, completion and chest claims run in Rust/WASM',async()=>{
  const [{st},{claim,syncQuests,todaysQuests}]=await Promise.all([
    import('./src/core/store.js'),
    import('./src/features/challenges/engine.js')
  ]);
  const previous={dt:st.dt,dq:st.dq,dc:st.dc,xt:st.xt,mc:st.mc,c:st.c,g:st.g};
  const oldDocument=globalThis.document;
  const oldCustomEvent=globalThis.CustomEvent;
  const events=[];
  globalThis.document={dispatchEvent:event=>events.push(event)};
  globalThis.CustomEvent=class CustomEvent {
    constructor(type,options){this.type=type;this.detail=options?.detail}
  };
  try{
    st.dt='2026-12-31';
    st.dq={done:{},got:{}};
    st.dc={prac:2,sec:600};
    st.xt=20;
    st.mc={n:0,goal:1,done:0};
    st.c={};
    st.g=0;
    assert.deepEqual(todaysQuests().map(quest=>quest.id),['xp','prac','time']);
    assert.equal(syncQuests(),true);
    assert.equal(st.c.dq,3);
    assert.equal(st.c.dqd,1);
    assert.equal(st.c.mon,1);
    assert.equal(st.mc.n,3);
    assert.equal(st.mc.done,1);
    assert.equal(st.g,60);
    assert.deepEqual(events.map(event=>event.type),['quest:done','month:done']);
    assert.deepEqual(events[0].detail,{count:3});
    assert.equal(syncQuests(),false);
    assert.equal(st.c.dq,3);
    assert.equal(claim(2),40);
    assert.equal(st.c.chest,1);
    assert.equal(st.c.gem,100);
    assert.equal(claim(2),0);
  }finally{
    Object.assign(st,previous);
    if(oldDocument===undefined)delete globalThis.document;
    else globalThis.document=oldDocument;
    if(oldCustomEvent===undefined)delete globalThis.CustomEvent;
    else globalThis.CustomEvent=oldCustomEvent;
  }
});

test('lesson tuning consumes the Rust-selected exercise and keeps its stable metadata',async()=>{
  const {lessons}=await import('./src/data/exercises.js');
  const lessonId=Object.keys(lessons).find(id=>lessons[id].some(exercise=>exercise.t==='mc')&&lessons[id].some(exercise=>exercise.t==='type'));
  assert.ok(lessonId);
  const {tune}=await import('./src/features/lesson/adaptive.js');
  const session={id:lessonId,ex:[{t:'mc',q:'not in this lesson',_lessonId:lessonId}]};
  tune(session);
  const selected=session.ex[0];
  assert.ok(lessons[lessonId].some(exercise=>exercise.q===selected.q));
  assert.equal(selected._lessonId,lessonId);
  assert.equal(selected._exerciseId,`${lessonId}:${selected._exerciseIndex}`);
});
