import test from 'node:test';
import assert from 'node:assert/strict';
import {gradeExercise,norm} from './src/services/validate.js';
import {advanceBossAi,advanceBossCombat,advanceBossFinish,advanceBossHero,shopApplyAction as applyShopAction,shopItemView,shopPassView,shopStoreView,clanMemberRanking,beginBossDeath,finishBossWin,gameClamp,resolveBossAnswer,resumeBossRound,shopRotation,stunBossHero,advanceRunState,resolveRunAnswer,pathNodeStatus,leagueBoardModel,leagueGroupModel,weekActivityDays,lessonSummaryCopy,lessonSummarySteps,gameFxBurst,gameFxStep,isoMixComponent,isoSmoothstep,personSprite,skyGradient,spriteEnemyBox,spriteShadeChannel} from './src/wasm/client-logic.js';
import {mix,sm,box as isoBox} from './src/world/iso.js';
import {THEMES} from './src/game/themes.js';
import {lineChart} from './src/features/social/chart.js';
import {renderXpPanel} from './src/wasm/client-logic.js';
import {face} from './src/features/achievements/faces.js';
import {badge} from './src/features/leagues/badges.js';
import {LEAGUES} from './src/data/leagues.js';
import {esc,fmt,hue,ava,fl,who,modal} from './src/features/social/ui.js';
import {rnd,hex,palette} from './src/world/iso.js';
import {sky as introSky,land as introLand} from './src/features/intro/kit.js';
import {rnd as pixelRnd,rect as pixelRect,disc as pixelDisc,bands as pixelBands,sprite as pixelSprite} from './src/pixel/draw.js';
import {introDraw,introGeometryPlot} from './src/wasm/client-logic.js';
import {clamp,timers as gameTimersAdapter} from './src/game/kit.js';
import {enemyBox,shade,drawHero,drawEnemy,weapon,bang,drawTrophy,drawShot,shadow} from './src/game/sprites.js';
import {gameSpriteDraw} from './src/wasm/client-logic.js';
import {courseOutline,revisionUnit3Report,arrangeExercises,selectAdaptiveExercise,rolloverState,migrateXpHistory,dailyChallengeIds,initializeLocalState,markLessonsDone,evaluateSkipLog,createPlacementPlan,placementProgress,placementSummary,practiceHeartSet,sectionSkipProgressPlan,scoreMyCourses,migrateCourseState,composeCurriculum,gradeTheorySession,practiceHomeModel,prepareLessonSession,tuneLessonExercises,appendLearningEventState,normalizePreferences,mergePreferences,queueXpState,prepareXpBatch,settleXpBatch,isGuestSession,sessionStoreKey,googleClientSession,normalizeApiResponse,leagueCycle,syncableAccountState,shouldAdoptServerState,sanitizeGuestXpHistory,mergeConflictState,mergeLeagueSettlement,rustNonRevealingHint,rustHintDoesNotExposeExplanation,settleLesson,gradeLessonAnswer,aggregateLessonCompletion,selectReplacementExercise} from './src/wasm/client-logic.js';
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

test('adventure particle creation and simulation run in Rust/WASM',()=>{
  const particles=gameFxBurst({
    x:10,y:20,n:2,sp:40,up:30,colors:['red','blue'],
    random:[0,.25,.5,.2,.75,1,0,.9]
  });
  assert.deepEqual(particles,[
    {x:10,y:20,vx:-40,vy:-15.5,l:.8,c:'red',s:2},
    {x:10,y:20,vx:20,vy:-38,l:.5,c:'blue',s:1}
  ]);
  assert.deepEqual(gameFxStep(particles,.1),[
    {x:6,y:18.45,vx:-40,vy:-2.5,l:.7000000000000001,c:'red',s:2},
    {x:12,y:16.2,vx:20,vy:-25,l:.4,c:'blue',s:1}
  ]);
  assert.deepEqual(gameFxStep([{x:0,y:0,vx:0,vy:0,l:.5,c:'x',s:1}],.5),[]);
});

test('isometric person geometry, lighting, and idle bob run in Rust/WASM',()=>{
  const commands=personSprite({
    x:10,y:30,t:0,hair:[100,90,80],coat:[200,100,50],ambient:[1,1,1]
  });
  assert.equal(commands.length,14);
  assert.deepEqual(commands[0],{
    color:'rgba(0,0,0,.25)',rects:[[5,29,10,2]]
  });
  assert.equal(commands[1].color,'rgb(46,33,25)');
  assert.deepEqual(commands[1].rects[0],[7,25,1,5]);
  assert.equal(commands[12].color,'rgb(242,198,160)');
  assert.deepEqual(commands[13].rects,[[8,14,1,1],[11,14,1,1]]);
  const bobbing=personSprite({
    x:10,y:30,t:Math.PI/6,hair:[100,90,80],coat:[200,100,50],
    skin:[240,190,150],ambient:[1,1,1]
  });
  assert.equal(bobbing[1].rects[0][1],23);
  assert.equal(bobbing[13].rects[0][1],12);
});

test('isometric palette blending and zone smoothing run in Rust/WASM',()=>{
  assert.equal(isoMixComponent(0.5,1,0.25),0.625);
  assert.equal(isoSmoothstep(0,1,-0.5),0);
  assert.equal(isoSmoothstep(0,1,0.5),0.5);
  assert.equal(isoSmoothstep(0,1,1.5),1);
  assert.ok(Number.isNaN(isoSmoothstep(2,2,2)));
  assert.deepEqual(mix([0.5,0],[1,1],0.25),[0.625,0.25]);
  assert.equal(sm(0,1,0.5),0.5);
});

test('adventure bounds use Rust clamp semantics in the game adapter',()=>{
  assert.equal(gameClamp(5,0,4),4);
  assert.equal(gameClamp(-5,0,4),0);
  assert.equal(gameClamp(5,8,4),8);
  assert.ok(Number.isNaN(gameClamp(Number.NaN,0,1)));
  assert.ok(Number.isNaN(gameClamp(.5,Number.NaN,1)));
  assert.equal(clamp(2,0,4),2);
});

test('enemy collision dimensions and sprite shading are Rust-backed',()=>{
  assert.deepEqual(spriteEnemyBox('golem'),{w:16,h:17});
  assert.deepEqual(spriteEnemyBox('beast',2.3),{w:59.8,h:32.199999999999996});
  assert.throws(()=>spriteEnemyBox('unknown'),/Tipo de enemigo/);
  assert.equal(spriteShadeChannel(16,.15),18);
  assert.equal(spriteShadeChannel(255,.15),255);
  assert.equal(shade('#1020ff',.15),'rgb(18,36,255)');
  assert.equal(shade('#000f80',-.2),'rgb(0,12,102)');
  assert.deepEqual(enemyBox('bird',2),{w:28,h:52});
});

test('adventure sky gradients are computed once in Rust/WASM with legacy RGB truncation',()=>{
  assert.deepEqual(skyGradient('#000000','#ffffff',4),[
    'rgb(0,0,0)','rgb(63,63,63)','rgb(127,127,127)','rgb(191,191,191)'
  ]);
  assert.deepEqual(skyGradient('#F2A65A','#FFE6B0',3),[
    'rgb(242,166,90)','rgb(246,187,118)','rgb(250,208,147)'
  ]);
  assert.deepEqual(skyGradient('#000000','#ffffff',0),[]);
  assert.throws(()=>skyGradient('red','#ffffff',1),/color inicial/);
  const rgb=color=>[1,3,5].map(index=>parseInt(color.slice(index,index+2),16));
  for(const {sky:[start,end]} of Object.values(THEMES)){
    const from=rgb(start),to=rgb(end);
    const expected=Array.from({length:58},(_,index)=>{
      const channels=from.map((value,channel)=>(value+(to[channel]-value)*index/58)|0);
      return `rgb(${channels})`;
    });
    assert.deepEqual(skyGradient(start,end,58),expected);
  }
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

test('unit three review report generation runs in Rust/WASM',()=>{
  const report=revisionUnit3Report({
    courses:[{id:'ingenieria-computacion',units:[{n:3,section:1,title:'Sociedad',place:'Campus',nodes:[
      {title:'Economía',lessons:['lesson-a']}
    ]}]}],
    lessons:{'lesson-a':[{t:'mc',q:'Pregunta',o:['Respuesta'],a:0,why:'Justificación'}]}
  });
  assert.equal(report.questionCount,1);
  assert.match(report.markdown,/Pregunta \| Respuesta \| Justificación/);
  assert.throws(()=>revisionUnit3Report({courses:[],lessons:{}}),/programa/);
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


test('preference defaults and patches are normalized by Rust/WASM (with stale-WASM fallback)',()=>{
  const defaults=normalizePreferences({
    defaultLanguage:'es-MX',
    defaultTranslationUrl:'/api/translation'
  });
  assert.deepEqual(defaults,{
    sfx:1,music:1,anim:1,msg:1,ai:1,theme:'auto',
    url:'',model:'',key:'',lang:'es-MX',
    translationUrl:'/api/translation'
  });

  const updated=mergePreferences({
    current:{...defaults,music:0,lang:'es'},
    patch:{sfx:false,theme:'dark'}
  });
  assert.equal(updated.sfx,0);
  assert.equal(updated.music,0);
  assert.equal(updated.theme,'dark');
  assert.equal(updated.lang,'es');

  const safe=normalizePreferences({
    saved:{anim:2,theme:'x'.repeat(100),key:'k'.repeat(5000)},
    defaultLanguage:'es'
  });
  assert.equal(safe.anim,1);
  assert.equal(safe.theme,'auto');
  assert.equal(safe.key,'');
});

test('XP synchronization queue, frozen batches and acknowledgements run in Rust/WASM',()=>{
  let queue=queueXpState({queue:{pending:4},amount:2.9});
  assert.equal(queue.pending,6);

  let prepared=prepareXpBatch({queue,max:600});
  assert.deepEqual(prepared.batch,{seq:1,xp:6});
  assert.equal(prepared.queue.pending,0);

  queue=queueXpState({queue:prepared.queue,amount:9});
  prepared=prepareXpBatch({queue,max:600});
  assert.deepEqual(prepared.batch,{seq:1,xp:6});
  assert.equal(prepared.queue.pending,9);

  const acknowledged=settleXpBatch({queue:prepared.queue,seq:1});
  prepared=prepareXpBatch({queue:acknowledged,max:600});
  assert.deepEqual(prepared.batch,{seq:2,xp:9});

  const large=prepareXpBatch({queue:{pending:1250},max:600});
  assert.deepEqual(large.batch,{seq:1,xp:600});
  assert.equal(large.queue.pending,650);

  const discarded=settleXpBatch({queue:large.queue,seq:1});
  assert.equal(discarded.inflight,null);
  assert.equal(discarded.pending,650);
});

test('guest detection, local session keys and Google session projection run in Rust/WASM',()=>{
  assert.equal(isGuestSession(null),true);
  assert.equal(isGuestSession({id:'guest'}),true);
  assert.equal(isGuestSession({provider:'guest',id:'temporary'}),true);
  assert.equal(isGuestSession({id:'user-1',provider:'google'}),false);
  assert.equal(sessionStoreKey(null),'cq2');
  assert.equal(sessionStoreKey({id:'guest'}),'cq2');
  assert.equal(sessionStoreKey({id:'user-1'}),'cq2_user-1');
  assert.equal(sessionStoreKey({}),'cq2_undefined');

  assert.deepEqual(googleClientSession({
    user:{
      id:'user-1',
      name:'',
      email:'learner@example.test',
      picture:'https://example.test/avatar.png'
    }
  }),{
    id:'user-1',
    name:'learner@example.test',
    email:'learner@example.test',
    pic:'https://example.test/avatar.png',
    provider:'google'
  });
});

test('API response envelopes and unauthorized signalling are normalized in Rust/WASM',()=>{
  assert.deepEqual(normalizeApiResponse({
    status:200,ok:true,body:{user:{id:'u1'}}
  }),{
    ok:true,data:{user:{id:'u1'}},unauthorized:false
  });

  assert.deepEqual(normalizeApiResponse({
    status:403,ok:false,
    body:{error:{code:'forbidden',message:'No permitido.'}}
  }),{
    ok:false,unauthorized:false,
    error:{
      status:403,code:'forbidden',message:'No permitido.',
      extra:{code:'forbidden',message:'No permitido.'}
    }
  });

  assert.deepEqual(normalizeApiResponse({
    status:502,ok:false,body:null
  }),{
    ok:false,unauthorized:false,
    error:{status:502,code:'error',message:'Error 502',extra:{}}
  });

  assert.equal(normalizeApiResponse({
    status:401,ok:false,quiet401:true
  }).unauthorized,false);
  assert.equal(normalizeApiResponse({
    status:401,ok:false
  }).unauthorized,true);
});

test('account synchronization conflict rules and guest XP import sanitation run in Rust/WASM',()=>{
  const events=Array.from({length:305},(_,id)=>({id}));
  const syncable=syncableAccountState({
    state:{
      me:{name:'Local'},since:'date',lg:2,cy:3,lres:{},fr:['a'],bl:['b'],
      rp:[],cl:{},myclan:{},xp:100,learning:{events}
    }
  });
  for(const key of ['me','since','lg','cy','lres','fr','bl','rp','cl','myclan']){
    assert.equal(Object.hasOwn(syncable,key),false);
  }
  assert.equal(syncable.xp,100);
  assert.equal(syncable.learning.events.length,300);
  assert.equal(syncable.learning.events[0].id,5);

  assert.equal(shouldAdoptServerState({
    server:{version:4,data:{xp:100}},local:{xp:80},localVersion:3
  }),true);
  assert.equal(shouldAdoptServerState({
    server:{version:4,data:{xp:70}},local:{xp:80},localVersion:3
  }),false);
  assert.equal(shouldAdoptServerState({
    server:{version:2,data:{xp:100}},local:{xp:80},localVersion:3
  }),false);
  assert.equal(shouldAdoptServerState({
    server:{version:2,data:{xp:100}},local:null,localVersion:3
  }),true);

  assert.deepEqual(sanitizeGuestXpHistory({
    history:{
      '2027-01-01':4500.9,
      '2027-01-02':0,
      'invalid-date':500,
      '2027-01-03':-1
    }
  }),{'2027-01-01':4000});

  assert.deepEqual(mergeConflictState({
    local:{xp:10,me:{name:'local'},wk:2,fr:['friend']},
    serverData:{xp:20,me:{name:'server'},wk:5,fr:['server-friend'],learning:{}}
  }),{
    xp:20,me:{name:'local'},wk:2,fr:['friend'],learning:{}
  });
});

test('league cycle IDs, progress, end time and countdown come from Rust/WASM',()=>{
  const start=leagueCycle({now:0,level:-3});
  assert.equal(start.days,5);
  assert.equal(start.maxLevel,50);
  assert.equal(start.id,0);
  assert.equal(start.end,432000000);
  assert.equal(start.fraction,0);
  assert.equal(start.timeLeft,'5 d 0 h');
  assert.equal(start.level,0);

  const middle=leagueCycle({now:216000000,level:1.8});
  assert.equal(middle.id,0);
  assert.equal(middle.fraction,0.5);
  assert.equal(middle.timeLeft,'2 d 12 h');
  assert.equal(middle.level,1);

  const next=leagueCycle({now:432000000,level:1000});
  assert.equal(next.id,1);
  assert.equal(next.fraction,0);
  assert.equal(next.level,50);
});

test('league settlement merge keeps cycle XP, resets on new cycle and shows each result once',()=>{
  const same=mergeLeagueSettlement({
    state:{lg:1,cy:5,wk:120,lres:{cycle:4}},
    response:{level:2,cycle:{id:5},cycleXp:150,result:{cycle:5}}
  });
  assert.deepEqual(same,{
    state:{lg:2,cy:5,wk:150,lres:{cycle:5}},
    fresh:true
  });

  const lower=mergeLeagueSettlement({
    state:same.state,
    response:{level:2,cycle:{id:5},cycleXp:90,result:{cycle:5}}
  });
  assert.equal(lower.state.wk,150);
  assert.equal(lower.fresh,false);

  const nextCycle=mergeLeagueSettlement({
    state:lower.state,
    response:{level:3,cycle:{id:6},cycleXp:25,result:null}
  });
  assert.deepEqual(nextCycle,{
    state:{lg:3,cy:6,wk:25,lres:{cycle:5}},
    fresh:false
  });
});

test('skip-test completion marks new lessons and score in Rust/WASM exactly once',()=>{
  const result=markLessonsDone({
    state:{pl:{'lesson-1':1,'lesson-3':1}},
    lessonIds:['lesson-1','lesson-2','lesson-2','lesson-3','lesson-4'],
    score:50,
    lessonScore:10
  });
  assert.equal(result.completed,2);
  assert.deepEqual(result.pl,{
    'lesson-1':1,'lesson-2':1,'lesson-3':1,'lesson-4':1
  });
  assert.equal(result.score,70);
  assert.equal(result.before,2);
  assert.equal(result.after,2);

  const unchanged=markLessonsDone({
    state:{pl:result.pl},
    lessonIds:['lesson-1','lesson-2','lesson-3','lesson-4'],
    score:70,
    lessonScore:10
  });
  assert.equal(unchanged.completed,0);
  assert.equal(unchanged.score,70);
});

test('skip-test pass criteria and continuation limits are evaluated in Rust/WASM',()=>{
  const partial=evaluateSkipLog({
    log:[{ok:true},{ok:false}],total:4,maxWrong:1
  });
  assert.deepEqual(partial,{
    answered:2,total:4,wrong:1,correct:1,
    canContinue:true,passed:false
  });

  const passed=evaluateSkipLog({
    log:[{ok:true},{ok:false},{ok:true}],total:3,maxWrong:1
  });
  assert.deepEqual(passed,{
    answered:3,total:3,wrong:1,correct:2,
    canContinue:false,passed:true
  });

  const failed=evaluateSkipLog({
    log:[{ok:true},{ok:false},{ok:false}],total:3,maxWrong:1
  });
  assert.equal(failed.passed,false);
  assert.equal(failed.canContinue,false);
  assert.equal(failed.wrong,2);

  const empty=evaluateSkipLog({log:[],total:3,maxWrong:1});
  assert.equal(empty.canContinue,true);
  assert.equal(empty.passed,false);
});

test('safe hint authoring and direct-answer protection are executed by Rust/WASM',()=>{
  const mc={
    t:'mc',
    q:'¿Cuál es la derivada de x³?',
    o:['3x²','x²'],
    a:0,
    why:'La regla de la potencia da 3x².'
  };
  const generic=rustNonRevealingHint({exercise:mc,failedAttempts:2});
  assert.ok(typeof generic==='string'&&generic.length>20);
  assert.equal(rustHintDoesNotExposeExplanation({exercise:mc,hint:generic}),true);
  assert.equal(generic.includes('3x²'),false);

  const authored={
    t:'type',
    a:['42'],
    why:'La solución es 42.',
    safeHintsReviewed:true,
    safeHints:['Identifica las variables.','Descompón el problema en dos relaciones.']
  };
  assert.equal(rustNonRevealingHint({exercise:authored,failedAttempts:1}),'Identifica las variables.');
  assert.equal(rustNonRevealingHint({exercise:authored,failedAttempts:2}),'Descompón el problema en dos relaciones.');

  const unsafe={
    t:'type',
    answer:'سبعة',
    safeHintsReviewed:true,
    safeHints:['La respuesta es سبعة.']
  };
  const safe=rustNonRevealingHint({exercise:unsafe,failedAttempts:2});
  assert.equal(safe.includes('سبعة'),false);
  assert.equal(rustHintDoesNotExposeExplanation({exercise:unsafe,hint:safe}),true);

  const chinese={
    t:'type',
    correctAnswer:'七',
    safeHintsReviewed:true,
    safeHints:['El valor es 七.']
  };
  const safeChinese=rustNonRevealingHint({exercise:chinese,failedAttempts:2});
  assert.equal(safeChinese.includes('七'),false);
  assert.equal(rustHintDoesNotExposeExplanation({exercise:chinese,hint:safeChinese}),true);
});

test('lesson settlement centralizes XP, gems, completion and course score in Rust/WASM',()=>{
  const result=settleLesson({
    state:{
      xp:100,wk:20,xt:300,xh:{'2027-01-01':10},
      g:40,c:{gem:15},hp:3,
      pl:{'lesson-a':1},sc:{'course-a':50}
    },
    gain:45,boss:false,multiplier:false,
    practice:false,perfect:true,
    lessonId:'lesson-b',courseId:'course-a',
    lessonScore:10,day:'2027-01-01',maxHp:5
  });
  assert.equal(result.earnedXp,45);
  assert.equal(result.totalGems,5);
  assert.equal(result.patch.xp,145);
  assert.equal(result.patch.wk,65);
  assert.equal(result.patch.xt,345);
  assert.equal(result.patch.xh['2027-01-01'],55);
  assert.equal(result.patch.g,45);
  assert.equal(result.patch.c.gem,20);
  assert.equal(result.patch.pl['lesson-b'],1);
  assert.equal(result.patch.sc['course-a'],60);
  assert.equal(result.patch.ls,1);
  assert.equal(result.patch.pf,1);
  assert.deepEqual(result.score,{before:2,after:2,value:60});

  const boss=settleLesson({
    state:{xp:0,wk:0,xt:0,xh:{},g:0,c:{},hp:5},
    gain:30,boss:true,multiplier:true,
    practice:false,perfect:false,
    lessonId:'boss-lesson',courseId:'course',
    lessonScore:10,day:'2027-01-01',maxHp:5
  });
  assert.equal(boss.earnedXp,100);
  assert.equal(boss.totalGems,15);
  assert.equal(boss.patch.xh['2027-01-01'],100);
  assert.equal(boss.patch.pf,undefined);

  const practice=settleLesson({
    state:{xp:10,wk:10,xt:10,xh:{},g:8,c:{gem:2},hp:4,pl:{},sc:{}},
    gain:12,boss:false,multiplier:false,
    practice:true,perfect:false,
    lessonId:'practice-lesson',courseId:'course',
    lessonScore:10,day:'2027-01-01',maxHp:5
  });
  assert.equal(practice.patch.hp,5);
  assert.equal(practice.patch.xp,22);
  assert.equal(practice.patch.g,13);
  assert.equal(practice.patch.ls,undefined);
  assert.equal(practice.patch.pl,undefined);
  assert.equal(practice.patch.sc,undefined);
  assert.equal(practice.score,null);
});

test('Rust appends validated analytics events and updates lesson/program rollups',()=>{
  const result=appendLearningEventState({
    learning:null,
    eventId:'evt-1',
    at:1735750000000,
    now:1735750000000,
    event:{
      kind:'answer',
      courseId:' course-one ',
      lessonId:'lesson-one',
      sessionId:'session-one',
      exerciseId:'exercise-one',
      correct:true,
      attemptNo:1,
      responseMs:1200,
      type:'mc',
      mode:'lesson',
      unitId:'unit-one',
      unitNumber:2,
      sectionId:'section-one',
      sectionNumber:1,
      sectionTitle:'Section',
      subjectId:'subject-one',
      rawAnswer:'must-not-be-stored'
    }
  });
  assert.equal(result.added,true);
  assert.equal(result.event.eventId,'evt-1');
  assert.equal(result.event.courseId,' course-one ');
  assert.equal(result.event.rawAnswer,undefined);
  assert.equal(result.learning.version,4);
  assert.equal(result.learning.events.length,1);
  assert.equal(result.learning.updatedAt,1735750000000);
  // clean_id keeps surrounding whitespace, matching the persisted event identifier.
  assert.equal(result.learning.lessonStats[' course-one ::lesson-one'].attempts,1);
  assert.equal(result.learning.lessonStats[' course-one ::lesson-one'].correct,1);
  assert.equal(result.learning.programs[' course-one '].attempts,1);
  assert.equal(result.learning.programs[' course-one '].correct,1);
});

test('Rust migrates version 3 analytics and preserves existing program aggregates',()=>{
  const result=appendLearningEventState({
    learning:{
      version:3,
      events:[{
        eventId:'old',at:1000,kind:'answer',
        courseId:'c',lessonId:'l',sessionId:'s',
        exerciseId:'e',correct:true,attemptNo:1,
        responseMs:500,type:'type',mode:'lesson'
      }],
      programs:{c:{attempts:7,correct:5,wrong:2,hints:0,completedLessons:1,lastAt:900}},
      updatedAt:1000
    },
    eventId:'new',
    at:2000,
    now:2000,
    event:{
      kind:'answer',courseId:'c',lessonId:'l',
      sessionId:'s2',exerciseId:'e2',correct:false,
      attemptNo:1,responseMs:800,type:'type',mode:'practice'
    }
  });
  assert.equal(result.learning.version,4);
  assert.equal(result.learning.lessonStats['c::l'].attempts,2);
  assert.equal(result.learning.programs.c.attempts,8);
  assert.equal(result.learning.programs.c.correct,5);
  assert.equal(result.learning.programs.c.wrong,3);
});

test('Rust caps learning history at 5000 and rejects invalid events without mutation',()=>{
  const events=Array.from({length:5000},(_,index)=>({
    eventId:`old-${index}`,at:index,kind:'answer',
    courseId:'c',lessonId:'l',sessionId:'s',
    exerciseId:'e',correct:true,attemptNo:1,
    responseMs:100,type:'mc',mode:'lesson'
  }));
  const result=appendLearningEventState({
    learning:{version:4,events,lessonStats:{},programs:{}},
    eventId:'latest',at:6000,now:6000,
    event:{kind:'answer',courseId:'c',lessonId:'l',correct:true}
  });
  assert.equal(result.learning.events.length,5000);
  assert.equal(result.learning.events[0].eventId,'old-1');
  assert.equal(result.learning.events[4999].eventId,'latest');

  const invalid=appendLearningEventState({
    learning:{version:4,events:[],lessonStats:{},programs:{}},
    eventId:'invalid',at:7000,
    event:{kind:'unknown',courseId:'c',lessonId:'l'}
  });
  assert.equal(invalid.added,false);
  assert.equal(invalid.learning.events.length,0);
});


test('social XP chart geometry and SVG escaping are rendered by Rust/WASM',()=>{
  const svg=lineChart({
    labels:['L','M'],
    series:[{name:'Ana <script>',color:'#1cb0f6',vals:[0,20]}]
  });
  assert.ok(svg.includes('viewBox="0 0 600 250"'));
  assert.ok(svg.includes('points="46,220 586,14"'));
  assert.ok(svg.includes('aria-label="Gráfica de EXP: Ana &lt;script&gt; 20 EXP"'));
  assert.ok(svg.includes('<title>Ana &lt;script&gt;: 0 EXP</title>'));
  assert.ok(!svg.includes('<script>'));
});


test('social XP panel cards, period tabs, legend and SVG are rendered by Rust/WASM',()=>{
  const markup=renderXpPanel({
    gran:'month',
    range:'Últimos 12 meses',
    labels:['Ene','Feb'],
    periods:{day:'1',month:'1,234',year:'12,345'},
    series:[
      {name:'Ana <script>',color:'#1cb0f6',vals:[1,19],formattedTotal:'20'},
      {name:'Tú',color:'var(--tx)',vals:[0,30],formattedTotal:'30'}
    ]
  });
  assert.ok(markup.includes('<div class="xc"><b>1</b><small>EXP hoy</small></div>'));
  assert.ok(markup.includes('<div class="xc on"><b>1,234</b><small>EXP este mes</small></div>'));
  assert.ok(markup.includes('aria-selected="true" class="sel" data-gran="month"'));
  assert.ok(markup.includes('Ana &lt;script&gt;'));
  assert.ok(markup.includes('<b class="mu">30 EXP</b>'));
  assert.ok(markup.includes('viewBox="0 0 600 250"'));
  assert.ok(!markup.includes('<script>'));
});


test('achievement faces and all league insignia SVGs are generated by Rust/WASM',()=>{
  const secret=face(-1,34);
  assert.ok(secret.includes('aria-label="Logro secreto"'));
  const elite=face(5,52,true);
  assert.ok(elite.includes('Dificultad Élite'));
  assert.ok(elite.includes('filter:grayscale(1) brightness(.62)'));
  assert.throws(()=>face(6),RangeError);

  assert.ok(LEAGUES.length>=14);
  for(let index=0;index<LEAGUES.length;index++){
    const svg=badge(LEAGUES[index],index,index===LEAGUES.length-1?120:100);
    assert.ok(svg.includes('aria-label="Liga '+LEAGUES[index].name+'"'));
    assert.ok(svg.includes('<path d="M50 6L88 18'));
  }
  assert.ok(badge(LEAGUES.at(-1),LEAGUES.length-1,120).includes('radialGradient'));
});


test('social UI escaping, formatting, identity links and modal markup are generated by Rust/WASM',()=>{
  assert.equal(esc('<tag>&"'), '&lt;tag&gt;&amp;&quot;');
  assert.equal(fmt(1234567.9), '1,234,567');
  assert.equal(fmt(-1234.1), '-1,235');
  assert.equal(hue('Ana'), 304);
  assert.equal(ava('A<&>'), '<span class="av" style="background:hsl(225 55% 45%)">A</span>');
  assert.equal(fl('MX'), '<i class="fg" title="MX">🇲🇽</i>');
  assert.equal(who('p"<','<Alex>'), '<button class="plk" data-player="p&quot;&lt;">&lt;Alex&gt;</button>');
  assert.equal(modal('<Título>','<p>trusted fragment</p>','Dialog &'),
    '<div class="pm" role="dialog" aria-modal="true" aria-label="Dialog &amp;"><div class="pmc"><h2>&lt;Título&gt;</h2><p>trusted fragment</p></div></div>');
});

test('isometric random, hex colors and palette conversion run in Rust/WASM',()=>{
  const expected=(a,b=0)=>{const x=Math.sin(a*127.1+b*311.7+7.3)*43758.5453;return x-Math.floor(x)};
  assert.equal(rnd(2,3),expected(2,3));
  assert.deepEqual(hex('#a1B2c3'),[161,178,195]);
  assert.deepEqual(palette({grass:'#78934b',stone:'#aaa79a'}),{
    grass:[120,147,75],stone:[170,167,154]
  });
});


test('adventure hero, enemy, trophy and weapon geometry is generated by Rust and painted through Canvas adapters',()=>{
  const commands=gameSpriteDraw({
    action:'hero',x:10,y:30,
    avatar:{skin:'#f2c6a0',hair:'#645040',shirt:'#c05030',style:0,glass:0,acc:1},
    options:{pose:'idle',dir:1}
  });
  assert.ok(commands.length>=20);
  assert.ok(commands.some(command=>command.color==='#ffc800'));
  assert.ok(commands.some(command=>command.color==='#f2c6a0'));
  const canvas={
    fillStyle:'',globalAlpha:1,rects:[],
    fillRect(x,y,w,h){this.rects.push([x,y,w,h,this.fillStyle,this.globalAlpha])},
    createRadialGradient(){return {addColorStop(){}}}
  };
  drawHero(canvas,10,30,{skin:'#f2c6a0',hair:'#645040',shirt:'#c05030',style:0,glass:0,acc:1},{pose:'idle'});
  assert.equal(canvas.rects.length,commands.length);
  const foe={body:'#999999',dark:'#333333',light:'#eeeeee',glow:'#ffcc00'};
  const enemyCommands=gameSpriteDraw({action:'enemy',kind:'golem',x:50,y:80,palette:foe,options:{state:'ask',t:0}});
  assert.ok(enemyCommands.some(command=>command.color==='#ff4b4b'));
  const enemyCanvas={...canvas,rects:[]};
  drawEnemy(enemyCanvas,50,80,'golem',{pal:foe,state:'ask',t:0});
  assert.equal(enemyCanvas.rects.length,enemyCommands.length);
  const trophy=gameSpriteDraw({action:'trophy',x:20,y:50,t:0,glow:1});
  assert.ok(trophy.some(command=>command.op==='gradient'));
  assert.equal(gameSpriteDraw({action:'bang',x:10,y:10,t:0}).length,4);
  assert.ok(gameSpriteDraw({action:'shot',x:1,y:1,color:'#fff',t:0}).length>=2);
});


test('intro cinematic sky colors and land tile placement are generated by Rust/WASM',()=>{
  const colors=introDraw({action:'sky',a:[0,10,20],b:[90,100,110]});
  assert.equal(colors.length,90);
  assert.equal(colors[0],'rgb(0,10,20)');
  assert.equal(colors[45],'rgb(45,55,65)');
  assert.equal(colors[89],'rgb(89,99,109)');
  const tiles=introDraw({action:'land',y0:40});
  assert.equal(tiles.length,172);
  assert.deepEqual(tiles[0],{x:0,y:43,width:8,height:3,color:[134,166,76]});
  assert.deepEqual(tiles[1],{x:16,y:43,width:8,height:3,color:[124,156,68]});

  const canvas={fillStyle:'',fills:[],fillRect(x,y,w,h){this.fills.push([x,y,w,h,this.fillStyle])}};
  introSky(canvas,[0,10,20],[90,100,110]);
  assert.equal(canvas.fills.length,90);
  assert.equal(canvas.fills[45][4],'rgb(45,55,65)');

  const ground={fillStyle:'',fills:[],fillRect(x,y,w,h){this.fills.push([x,y,w,h,this.fillStyle])}};
  introLand(ground,40);
  assert.ok(ground.fills.length>165);
});


test('pixel-art random samples, rectangles, discs, bands and sprite cells are generated by Rust/WASM',()=>{
  const expected=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
  assert.equal(pixelRnd(3),expected(3));
  const canvas={fillStyle:'',fills:[],fillRect(x,y,w,h){this.fills.push([x,y,w,h,this.fillStyle])}};
  pixelRect(canvas,'red',1.9,-2.9,4,5);
  assert.deepEqual(canvas.fills.pop(),[1,-2,4,5,'red']);
  pixelDisc(canvas,'white',5,5,2);
  assert.equal(canvas.fills.length,5);
  assert.deepEqual(canvas.fills[0],[5,3,1,1,'white']);
  assert.deepEqual(canvas.fills[1],[3,4,5,1,'white']);
  canvas.fills=[];
  pixelBands(canvas,10,6,['a','b']);
  assert.deepEqual(canvas.fills,[[0,0,10,4,'a'],[0,3,10,4,'b']]);
  canvas.fills=[];
  pixelSprite(canvas,['ab','.b'],{a:'red',b:'blue'},4,5);
  assert.deepEqual(canvas.fills,[[4,5,1,1,'red'],[5,5,1,1,'blue'],[5,6,1,1,'blue']]);
});


test('Rust computes isometric box faces while JS only paints them to Canvas',()=>{
  const canvas={fillStyle:'',fills:[],fillRect(x,y,w,h){this.fills.push([x,y,w,h,this.fillStyle])}};
  isoBox(canvas,10,20,8,3,[100,150,200],[1,1,1]);
  assert.equal(canvas.fills.length,25);
  assert.deepEqual(canvas.fills[0],[2,17,1,3,'rgb(80,120,160)']);
  assert.deepEqual(canvas.fills[8],[10,21,1,3,'rgb(62,93,124)']);
  assert.deepEqual(canvas.fills[16],[10,13,0,1,'rgb(100,150,200)']);
});

test('game timer queue ordering, due filtering and clearing are managed by Rust',()=>{
  const scheduler=gameTimersAdapter(),events=[];
  scheduler.at(2,()=>events.push('first'));
  scheduler.at(1,()=>events.push('second'));
  scheduler.tick(.5);
  assert.deepEqual(events,[]);
  scheduler.tick(1);
  assert.deepEqual(events,['second']);
  scheduler.tick(2);
  assert.deepEqual(events,['second','first']);
  scheduler.at(10,()=>events.push('late'));
  scheduler.clear();
  scheduler.tick(20);
  assert.deepEqual(events,['second','first']);
});


test('Rust samples intro curves for geometry, physics, programming and linear algebra',()=>{
  const circle=introGeometryPlot({id:'ga-intro',mode:'known',t:0});
  assert.equal(circle.length,21);
  assert.deepEqual(circle[0],{x:110,y:45});
  const polar=introGeometryPlot({id:'ga-polar',mode:'known',t:0});
  assert.deepEqual(polar[0],{x:114,y:45});
  const physics=introGeometryPlot({id:'fi-newton',mode:'known',t:0});
  assert.deepEqual(physics[0],{x:18,y:15});
  const programming=introGeometryPlot({id:'pr-algoritmos',mode:'program',index:0,t:0});
  assert.deepEqual(programming[0],{x:18,y:63});
  const linear=introGeometryPlot({id:'al-sistemas',mode:'linear',index:0,t:0});
  assert.deepEqual(linear[0],{x:18,y:23.02});
  assert.deepEqual(introGeometryPlot({id:'ga-intro',mode:'known',t:-10}),[]);
});


test('Rust grades lesson answers and applies rewards, combo, health and safe hints in one state transition',()=>{
  const success=gradeLessonAnswer({
    exercise:{t:'mc',q:'Choose',a:1},value:1,tries:0,ms:1200,
    practice:false,infinite:false,
    state:{hp:3,g:10,c:{gem:4},dc:{},cmb:2,la:0,seen:{}}
  });
  assert.equal(success.accepted,true);
  assert.equal(success.good,true);
  assert.equal(success.gain,13);
  assert.equal(success.bonus,3);
  assert.equal(success.combo,3);
  assert.equal(success.state.g,12);
  assert.equal(success.state.c.gem,6);
  assert.equal(success.state.c.ok,1);
  assert.equal(success.state.dc.ft,1);
  assert.equal(success.state.hp,3);

  const retry=gradeLessonAnswer({
    exercise:{t:'type',a:['42']},value:'42',tries:2,ms:8000,
    state:{hp:2,g:0,c:{},dc:{},cmb:0}
  });
  assert.equal(retry.good,true);
  assert.equal(retry.gain,5);
  assert.equal(retry.bonus,0);
  assert.equal(retry.state.c.retry,1);
  assert.equal(retry.state.dc.ft,undefined);

  const wrong=gradeLessonAnswer({
    exercise:{t:'type',a:['42'],why:'La respuesta es 42.'},value:'incorrecto',
    tries:0,ms:9000,practice:false,infinite:false,
    state:{hp:2,g:0,c:{},dc:{},cmb:2}
  });
  assert.equal(wrong.good,false);
  assert.equal(wrong.tries,1);
  assert.equal(wrong.hp,1);
  assert.equal(wrong.state.hp,1);
  assert.equal(wrong.state.c.bad,1);
  assert.ok(!wrong.hint.includes('42'));
  assert.ok(!wrong.hint.includes('La respuesta'));

  const practice=gradeLessonAnswer({
    exercise:{t:'mc',a:0},value:1,tries:0,ms:1000,
    practice:true,state:{hp:0,g:0,c:{},dc:{}}
  });
  assert.equal(practice.state.hp,0);
  assert.equal(practice.hp,1);

  const locked=gradeLessonAnswer({
    locked:true,exercise:{t:'mc',a:1},value:1,state:{hp:2,c:{}}
  });
  assert.deepEqual(locked,{accepted:false});
});


test('Rust groups lesson completion records by each exercise original lesson',()=>{
  const groups=aggregateLessonCompletion({
    lessonId:'fallback',
    exercises:[
      {_lessonId:'lesson-a'},
      {_lessonId:'lesson-b'},
      {_lessonId:'lesson-a'},
      {}
    ],
    bad:[1,3],
    durationMs:{'lesson-a':3400,'lesson-b':500,fallback:900}
  });
  assert.deepEqual(groups,[
    {lessonId:'lesson-a',count:2,firstTryCorrect:2,durationMs:3400},
    {lessonId:'lesson-b',count:1,firstTryCorrect:0,durationMs:500},
    {lessonId:'fallback',count:1,firstTryCorrect:0,durationMs:900}
  ]);
});


test('Rust selects the next lesson exercise while preserving unit priority and boss type rules',()=>{
  const boss=selectReplacementExercise({
    boss:true,
    tiers:[['unit'],['course']],
    fallbackLessonIds:['unit','course'],
    pools:{
      unit:[
        {q:'choice',t:'mc'},
        {q:'typed',t:'type'}
      ],
      course:[{q:'course-typed',t:'type'}]
    },
    session:[{q:'current'}],
    seen:['current'],
    currentQuestion:'current',
    randomSeed:0
  });
  assert.equal(boss.q,'typed');
  assert.equal(boss._lessonId,'unit');
  assert.equal(boss._exerciseIndex,1);
  assert.equal(boss._exerciseId,'unit:1');

  const priority=selectReplacementExercise({
    boss:false,
    tiers:[['unit'],['course']],
    fallbackLessonIds:['unit','course'],
    pools:{
      unit:[{q:'unit-fresh',t:'mc'}],
      course:[{q:'course-fresh',t:'type'}]
    },
    session:[{q:'current'}],
    seen:['current'],
    currentQuestion:'current',
    randomSeed:0
  });
  assert.equal(priority.q,'unit-fresh');

  const fallback=selectReplacementExercise({
    boss:true,
    tiers:[['unit']],
    fallbackLessonIds:['unit'],
    pools:{unit:[
      {q:'current',t:'type'},
      {q:'seen-before',t:'mc'}
    ]},
    session:[{q:'current'}],
    seen:['current','seen-before'],
    currentQuestion:'current',
    randomSeed:0
  });
  assert.equal(fallback.q,'seen-before');
  assert.equal(fallback._exerciseId,'unit:1');

  const none=selectReplacementExercise({
    boss:false,
    tiers:[['unit']],
    fallbackLessonIds:['unit'],
    pools:{unit:[{q:'current',t:'mc'}]},
    session:[{q:'current'}],
    seen:['current'],
    currentQuestion:'current',
    randomSeed:0
  });
  assert.equal(none,null);
});


test('Rust advances the adventure run state for movement, encounter, victory and enemy animation',()=>{
  const hero=x=>({
    x,dir:1,fr:0,ft:0,pose:'idle',until:0,t0:0,
    flash:0,atk:0,jz:0,jv:0
  });
  const walking=advanceRunState({
    hero:hero(90),
    enemies:[{x:210,st:'idle',p:0,lunge:0,lt:-9}],
    idx:0,mode:'walk',cam:0,red:0,t:.05,dt:.05,
    left:0,right:1,moved:false,trophyX:490,width:192,stop:36
  });
  assert.equal(walking.hero.x,92.9);
  assert.equal(walking.hero.pose,'walk');
  assert.equal(walking.hero.ft,.45);
  assert.equal(walking.moved,true);
  assert.equal(walking.justMoved,true);
  assert.ok(walking.cam>0);
  assert.equal(walking.ask,false);

  const encounter=advanceRunState({
    hero:hero(174),
    enemies:[{x:210,st:'idle',p:0,lunge:0,lt:-9}],
    idx:0,mode:'walk',cam:0,red:0,t:1,dt:.016,
    left:0,right:0,moved:true,trophyX:490,width:192,stop:36
  });
  assert.equal(encounter.mode,'ask');
  assert.equal(encounter.ask,true);
  assert.equal(encounter.enemies[0].st,'ask');

  const victory=advanceRunState({
    hero:hero(350),enemies:[],
    idx:0,mode:'walk',cam:0,red:0,t:1,dt:.016,
    left:0,right:0,moved:true,trophyX:358,width:192,stop:36
  });
  assert.equal(victory.mode,'win');
  assert.equal(victory.win,true);

  const falling=hero(26);
  falling.jz=.01;falling.jv=-10;falling.flash=.3;
  const animation=advanceRunState({
    hero:falling,enemies:[{x:210,st:'dead',p:.2,lunge:0,lt:.75}],
    idx:0,mode:'ask',cam:0,red:.5,t:1,dt:.1,
    left:0,right:0,moved:true,trophyX:490,width:192,stop:36
  });
  assert.equal(animation.landed,true);
  assert.equal(animation.hero.jz,0);
  assert.ok(Math.abs(animation.hero.flash-.2)<1e-12);
  assert.ok(Math.abs(animation.red-.34)<1e-12);
  assert.ok(animation.enemies[0].p>.34);
  assert.ok(Math.abs(animation.enemies[0].lunge-13)<1e-9);

  const jumped=advanceRunState({
    hero:hero(90),enemies:[],idx:0,mode:'walk',cam:0,red:0,t:0,dt:0,
    left:0,right:0,moved:false,trophyX:490,width:192,stop:36,jump:true
  });
  assert.equal(jumped.jumped,true);
  assert.equal(jumped.hero.jz,.01);
  assert.equal(jumped.hero.jv,92);

  const ignored=advanceRunState({
    hero:hero(90),enemies:[],idx:0,mode:'win',cam:0,red:0,t:0,dt:0,
    left:0,right:0,moved:false,trophyX:490,width:192,stop:36,jump:true
  });
  assert.equal(ignored.jumped,false);
});

test('Rust advances boss hero movement, collisions, knockback and jump physics',()=>{
  const hero=()=>({
    x:34,y:80,dir:1,fr:0,ft:0,pose:'idle',until:0,t0:0,
    flash:0,inv:0,atk:0,jz:0,jv:0,kx:0
  });
  const moved=advanceBossHero({
    hero:hero(),mode:'fight',weapon:'melee',dt:.1,t:.1,
    left:0,right:1,up:0,down:0,red:0,
    minX:12,maxX:180,top:64,bottom:102,
    bossX:300,bossY:80,bossHalfWidth:20
  });
  assert.ok(Math.abs(moved.hero.x-39.4)<1e-9);
  assert.equal(moved.hero.pose,'walk');
  assert.equal(moved.moved,true);

  const jumped=advanceBossHero({
    hero:hero(),mode:'fight',weapon:'melee',dt:0,t:0,jump:true,
    left:0,right:0,up:0,down:0,red:0,
    minX:12,maxX:180,top:64,bottom:102,
    bossX:300,bossY:80,bossHalfWidth:20
  });
  assert.equal(jumped.jumped,true);
  assert.equal(jumped.hero.jv,92);
  assert.equal(jumped.hero.jz,.01);

  const collisionHero=hero();
  collisionHero.x=290;collisionHero.kx=10;
  const collision=advanceBossHero({
    hero:collisionHero,mode:'ask',weapon:'melee',dt:.1,t:.1,
    left:0,right:0,up:0,down:0,red:0,
    minX:12,maxX:400,top:64,bottom:102,
    bossX:300,bossY:80,bossHalfWidth:20
  });
  assert.ok(collision.hero.x>276);
  assert.ok(Math.abs(collision.hero.kx-1)<1e-9);
});

test('Rust runs the boss AI phases and projectile collision rules',()=>{
  const boss=state=>({
    x:200,y:80,st:state,until:2,dir:-1,flash:.2,lunge:1,
    shots:[],k:0,tx:100,ty:80
  });
  const hero=(x,y)=>({x,y,jz:0,inv:0});
  const moving=advanceBossAi({
    boss:boss('move'),hero:hero(100,90),dt:.1,t:1,
    bossWidth:40,bossHeight:30,arenaWidth:192,xMax:180,
    top:64,bottom:102,randomAim:.2,randomRest:.5
  });
  assert.equal(moving.boss.x,180);
  assert.ok(Math.abs(moving.boss.y-82.2)<1e-9);
  assert.equal(moving.boss.dir,-1);

  const aimingBoss=boss('move');
  aimingBoss.x=190;aimingBoss.until=.5;
  const aiming=advanceBossAi({
    boss:aimingBoss,hero:hero(150,88),dt:.1,t:1,
    bossWidth:40,bossHeight:30,arenaWidth:192,xMax:180,
    top:64,bottom:102,randomAim:.2,randomRest:.5
  });
  assert.equal(aiming.boss.st,'aim');
  assert.equal(aiming.boss.tx,150);
  assert.equal(aiming.boss.ty,88);

  const shootingBoss=boss('shoot');
  shootingBoss.until=.5;shootingBoss.k=2;
  const shooting=advanceBossAi({
    boss:shootingBoss,hero:hero(100,80),dt:.1,t:1,
    bossWidth:40,bossHeight:30,arenaWidth:192,xMax:180,
    top:64,bottom:102,randomAim:.2,randomRest:.5
  });
  assert.equal(shooting.boss.st,'rest');
  assert.equal(shooting.boss.shots.length,1);
  assert.equal(shooting.boss.k,3);
  assert.equal(shooting.boss.shots[0].vx,-86);

  const attackingBoss=boss('rest');
  attackingBoss.shots=[{x:80,y:69,vx:0,vy:0}];
  const attacked=advanceBossAi({
    boss:attackingBoss,hero:hero(80,80),dt:.1,t:1,
    bossWidth:40,bossHeight:30,arenaWidth:192,xMax:180,
    top:64,bottom:102,randomAim:.2,randomRest:.5
  });
  assert.equal(attacked.stunDir,-1);
  assert.equal(attacked.boss.shots.length,0);
});

test('Rust owns boss attack cooldowns, melee collision and hero projectile damage',()=>{
  const hero=()=>({
    x:100,y:80,dir:1,pose:'idle',until:0,t0:0,atk:0,hit:false,cd:0,shots:[]
  });
  const boss=()=>({x:130,y:80,hp:100,st:'move',flash:0,q:0,shots:[]});
  const common={mode:'fight',t:1,dt:.1,arenaWidth:192,bossWidth:30,attackRequested:true,held:false,questionThreshold:80};
  const melee=advanceBossCombat({...common,hero:hero(),boss:boss(),weapon:'melee'});
  assert.equal(melee.attackStarted,true);
  assert.equal(melee.hero.pose,'atk');
  assert.ok(Math.abs(melee.hero.cd-1.45)<1e-9);

  const distantBoss=boss();distantBoss.x=170;
  const ranged=advanceBossCombat({...common,hero:hero(),boss:distantBoss,weapon:'ranged'});
  assert.equal(ranged.rangedFired,true);
  assert.equal(ranged.hero.shots.length,1);
  assert.equal(ranged.hero.shots[0].x,133);

  const strikingHero=hero();
  strikingHero.pose='atk';strikingHero.atk=.5;
  const strikingBoss=boss();
  strikingBoss.x=120;strikingBoss.hp=85;
  const striking=advanceBossCombat({...common,attackRequested:false,hero:strikingHero,boss:strikingBoss,weapon:'melee'});
  assert.equal(striking.ask,true);
  assert.equal(striking.mode,'ask');
  assert.equal(striking.boss.hp,80);
  assert.equal(striking.hits.length,1);

  const shootingHero=hero();
  shootingHero.shots=[{x:110,y:70,vx:170,ly:80}];
  const shot=advanceBossCombat({...common,attackRequested:false,hero:shootingHero,boss:boss(),weapon:'melee'});
  assert.equal(shot.boss.hp,96);
  assert.equal(shot.hero.shots.length,0);
  assert.equal(shot.hits.length,1);
});

test('Rust applies boss stun and advances the boss defeat and trophy states',()=>{
  const stunned=stunBossHero({
    hero:{inv:0,kx:0,flash:0,pose:'walk',t0:0,until:0},
    mode:'fight',t:2,direction:-1,red:0
  });
  assert.equal(stunned.accepted,true);
  assert.equal(stunned.hero.kx,26);
  assert.equal(stunned.hero.pose,'hit');
  assert.equal(stunned.red,.35);
  assert.equal(stunBossHero({
    hero:stunned.hero,mode:'fight',t:2.1,direction:1,red:.35
  }).accepted,false);

  const falling=advanceBossFinish({
    mode:'loot',bossProgress:1,dt:.1,
    trophy:{x:96,y:-10,vy:0,land:96},hero:{x:96,y:80}
  });
  assert.ok(Math.abs(falling.trophy.y-(-8.6))<1e-9);
  assert.equal(falling.collected,false);
  const collected=advanceBossFinish({
    mode:'loot',bossProgress:1,dt:0,
    trophy:{x:96,y:96,vy:0,land:96},hero:{x:96,y:96}
  });
  assert.equal(collected.collected,true);
});


test('Rust owns run answer transitions and enemy hit/death timers',()=>{
  const hero=()=>({
    x:174,dir:1,fr:0,ft:0,pose:'idle',until:0,t0:0,
    flash:0,atk:0,jz:0,jv:0
  });
  const enemy=()=>({x:210,st:'ask',p:0,lunge:0,lt:-9});
  const good=resolveRunAnswer({
    hero:hero(),enemies:[enemy()],idx:0,t:1,good:true,red:0
  });
  assert.equal(good.mode,'good');
  assert.equal(good.hero.pose,'atk');
  assert.ok(Math.abs(good.enemies[0].hitAt-1.28)<1e-9);
  assert.ok(Math.abs(good.enemies[0].deadAt-1.6)<1e-9);

  const hit=advanceRunState({
    hero:good.hero,enemies:good.enemies,idx:0,mode:'good',cam:0,red:0,moved:true,
    t:1.3,dt:.02,left:0,right:0,trophyX:490,width:192,stop:36
  });
  assert.equal(hit.enemies[0].st,'hit');
  assert.deepEqual(hit.enemyHit,[0]);
  const dead=advanceRunState({
    hero:hit.hero,enemies:hit.enemies,idx:0,mode:'good',cam:0,red:0,moved:true,
    t:1.61,dt:.01,left:0,right:0,trophyX:490,width:192,stop:36
  });
  assert.equal(dead.enemies[0].st,'dead');
  assert.deepEqual(dead.enemyDead,[0]);
  assert.equal(dead.enemies[0].p,0);

  const wrong=resolveRunAnswer({
    hero:hero(),enemies:[enemy()],idx:0,t:2,good:false,red:0
  });
  assert.equal(wrong.mode,'bad');
  assert.equal(wrong.hero.x,160);
  assert.equal(wrong.hero.pose,'hit');
  assert.equal(wrong.hero.flash,.7);
  assert.equal(wrong.red,.5);
  assert.equal(wrong.enemies[0].lt,2);
});



test('Rust owns boss answer bonus, round resume, death, trophy and victory transitions',()=>{
  const hero=()=>({x:90,y:80,pose:'walk',t0:0,until:0,flash:0});
  const boss=()=>({x:150,y:80,hp:40,q:1,st:'roar',p:0,bonusAt:null,trophyReady:false});

  const good=resolveBossAnswer({
    hero:hero(),boss:boss(),mode:'ask',t:3,good:true,red:.2
  });
  assert.equal(good.mode,'special');
  assert.equal(good.hero.pose,'atk');
  assert.equal(good.boss.bonusAt,3.25);

  const wrong=resolveBossAnswer({
    hero:hero(),boss:boss(),mode:'ask',t:3,good:false,red:0
  });
  assert.equal(wrong.mode,'ask');
  assert.equal(wrong.hero.pose,'hit');
  assert.equal(wrong.hero.flash,.7);
  assert.equal(wrong.red,.5);

  const bonus=advanceBossFinish({
    mode:'special',boss:good.boss,bossProgress:0,trophy:null,hero:good.hero,
    dt:0,t:3.25,red:.3
  });
  assert.equal(bonus.bonusApplied,true);
  assert.equal(bonus.boss.hp,35);
  assert.equal(bonus.boss.flash,.4);
  assert.equal(bonus.red,0);

  const resumed=resumeBossRound({boss:bonus.boss,t:3.3});
  assert.equal(resumed.mode,'fight');
  assert.equal(resumed.boss.q,2);
  assert.equal(resumed.boss.st,'move');
  assert.ok(Math.abs(resumed.boss.until-4.7)<1e-9);

  const death=beginBossDeath({boss:resumed.boss,mode:'fight'});
  assert.equal(death.mode,'dying');
  assert.equal(death.boss.st,'dying');
  assert.equal(death.boss.p,0);

  const dissolved=advanceBossFinish({
    mode:'dying',boss:death.boss,bossProgress:.999,trophy:null,hero:hero(),
    dt:.01,t:5,red:.1,arenaWidth:192,trophyLand:96
  });
  assert.equal(dissolved.mode,'loot');
  assert.equal(dissolved.dissolved,true);
  assert.equal(dissolved.trophy.x,96);
  assert.equal(dissolved.trophy.y,-10);

  const won=finishBossWin({hero:hero(),trophy:dissolved.trophy,t:6});
  assert.equal(won.mode,'win');
  assert.equal(won.hero.pose,'win');
  assert.equal(won.trophy,null);
  assert.equal(won.wonAt,6);
});



test('Rust computes path node completion counts and the next lesson id',()=>{
  const partial=pathNodeStatus({
    node:{lessons:['lesson-a','lesson-b','lesson-c']},
    progress:{'lesson-a':true,'lesson-c':false}
  });
  assert.deepEqual(partial.lessonIds,['lesson-a','lesson-b','lesson-c']);
  assert.equal(partial.lessonCount,3);
  assert.equal(partial.completedCount,1);
  assert.equal(partial.done,false);
  assert.equal(partial.nextId,'lesson-b');

  const completed=pathNodeStatus({
    node:{lessons:['lesson-a','lesson-b']},
    progress:{'lesson-a':true,'lesson-b':true}
  });
  assert.equal(completed.completedCount,2);
  assert.equal(completed.done,true);
  assert.equal(completed.nextId,'lesson-a');

  const legacy=pathNodeStatus({
    node:{lessonId:'legacy'},
    progress:{legacy:true}
  });
  assert.deepEqual(legacy.lessonIds,['legacy']);
  assert.equal(legacy.done,true);
});



test('Rust builds the local weekly activity calendar across month, year and leap-day boundaries',()=>{
  const week=weekActivityDays({
    year:2027,month:1,day:1,weekday:4,
    labels:['L','Ma','Mi','J','V','S','D'],
    activity:{'Mon Dec 28 2026':true,'Fri Jan 1 2027':true}
  });
  assert.equal(week.length,7);
  assert.equal(week[0].date,'Mon Dec 28 2026');
  assert.equal(week[0].on,true);
  assert.equal(week[4].date,'Fri Jan 1 2027');
  assert.equal(week[4].on,true);
  assert.equal(week[4].now,true);
  assert.equal(week[5].date,'Sat Jan 2 2027');
  assert.equal(week[6].date,'Sun Jan 3 2027');
  const leap=weekActivityDays({
    year:2024,month:2,day:29,weekday:3,
    labels:['L','Ma','Mi','J','V','S','D'],activity:{'Thu Feb 29 2024':true}
  });
  assert.equal(leap[3].date,'Thu Feb 29 2024');
  assert.equal(leap[3].on,true);
  assert.equal(leap[4].date,'Fri Mar 1 2024');
});

test('Rust selects lesson-summary copy and screens from accuracy and progress',()=>{
  const perfect=lessonSummaryCopy({accuracy:100,practice:false});
  assert.deepEqual(perfect,{
    perfect:true,accuracyLabel:'INCREÍBLE',
    title:'¡Lección perfecta!',message:'No tuviste ningún error en esta lección'
  });
  const practice=lessonSummaryCopy({accuracy:95,practice:true});
  assert.equal(practice.title,'¡Práctica completada!');
  assert.equal(practice.accuracyLabel,'EXCELENTE');
  assert.equal(practice.message,'Casi perfecto, ¡sigue así!');
  const low=lessonSummaryCopy({accuracy:60,practice:false});
  assert.equal(low.accuracyLabel,'MUY BIEN');
  assert.equal(low.message,'Cada práctica cuenta. ¡Vas mejorando!');

  assert.deepEqual(lessonSummarySteps({
    score:{from:2,to:3},streak:5,streak0:4,quests:[]
  }),['result','score','streak','quests']);
  assert.deepEqual(lessonSummarySteps({
    score:{from:4,to:4},streak:2,streak0:2,quests:null
  }),['result']);
});



test('Rust owns placement question selection, stopping rules and recommendation text',()=>{
  const plan=createPlacementPlan([
    [{q:'a1'},{q:'a2'},{q:'a3'},{q:'a1'}],
    [{q:'b1'},{q:'b2'},{q:'b3'}]
  ],2,.25);
  assert.deepEqual(plan.counts,[2,2]);
  assert.equal(plan.total,4);
  assert.equal(plan.plan[0].length,2);
  assert.equal(plan.plan[1].length,2);
  assert.notEqual(plan.plan[0][0].q,plan.plan[0][1].q);

  const next=placementProgress({counts:[2,2,2],log:[{ok:true}]});
  assert.equal(next.finished,false);
  assert.equal(next.unit,0);
  assert.equal(next.question,1);
  const failed=placementProgress({
    counts:[2,2,2],log:[{ok:true},{ok:true},{ok:false},{ok:true}]
  });
  assert.equal(failed.finished,true);
  assert.equal(failed.passed,1);
  assert.equal(failed.failedAt,1);

  const all=placementProgress({counts:[2,1],log:[{ok:true},{ok:true},{ok:true}]});
  assert.equal(all.finished,true);
  assert.equal(all.passed,2);

  const units=[
    {title:'Fundamentos',n:1,section:'A',nodes:[{lessons:['l1','l2']},{lessonId:'l3'}]},
    {title:'Álgebra',n:2,section:'B',nodes:[{lessonId:'l4'}]}
  ];
  const summary=placementSummary({passed:1,units});
  assert.equal(summary.title,'¡Ya sabes bastante!');
  assert.equal(summary.text,'Como ya dominas «Fundamentos», deberías empezar por la Unidad 2, Sección B: Álgebra.');
  assert.deepEqual(summary.lessonIds,['l1','l2','l3']);
  const complete=placementSummary({passed:2,units});
  assert.equal(complete.title,'¡Dominas todo el programa!');
  assert.deepEqual(complete.lessonIds,['l1','l2','l3','l4']);
});



test('Rust builds the low-health practice set from completed lessons and filters code exercises',()=>{
  const preferred=practiceHeartSet({
    lessonIds:['first','second','third'],
    completed:{second:true},
    pools:[
      [{q:'a',t:'mc'}],
      [{q:'b',t:'code'},{q:'c',t:'mc'},{q:'d',t:'type'}],
      [{q:'e',t:'mc'}]
    ],
    limit:6,randomSeed:.3
  });
  assert.equal(preferred.length,2);
  for(const item of preferred){
    assert.equal(item._lessonId,'second');
    assert.notEqual(item.t,'code');
    assert.ok(Number.isInteger(item._exerciseIndex));
  }

  const fallback=practiceHeartSet({
    lessonIds:['a','b','empty','d'],
    completed:{},
    pools:[
      [{q:'a',t:'mc'}],
      [{q:'b',t:'mc'}],
      [],
      [{q:'d',t:'mc'}]
    ],
    limit:6,randomSeed:.8
  });
  assert.deepEqual(fallback.map(item=>item._lessonId).sort(),['a','b','d']);
});



test('Rust selects pending sections and their lesson IDs for the section-skip assessment',()=>{
  const result=sectionSkipProgressPlan({
    units:[
      {nodes:[{lessons:['done-a','done-b']}]},
      {nodes:[{lessons:['todo-a','todo-b']}]},
      {nodes:[{lessonId:'done-c'}]}
    ],
    progress:{'done-a':true,'done-b':true,'todo-a':false,'todo-b':false,'done-c':true},
    pools:[
      [{q:'done-1'}],
      [{q:'todo-1'},{q:'todo-2'},{q:'todo-3'}],
      [{q:'done-2'}]
    ],
    randomSeed:.4
  });
  assert.deepEqual(result.skippedIndices,[1]);
  assert.deepEqual(result.lessonIds,['todo-a','todo-b']);
  assert.equal(result.N,3);
  assert.equal(result.maxWrong,1);
  assert.equal(result.list.length,3);

  const multiple=sectionSkipProgressPlan({
    units:[
      {nodes:[{lessonId:'a'}]},
      {nodes:[{lessonId:'b'}]},
      {nodes:[{lessonId:'c'}]}
    ],
    progress:{a:false,b:false},
    pools:[[{q:'qa'}],[{q:'qb'}],[{q:'qc'}]],
    randomSeed:.1
  });
  assert.deepEqual(multiple.skippedIndices,[0,1,2]);
  assert.deepEqual(multiple.lessonIds,['a','b','c']);
  assert.equal(multiple.list.length,3);
});



test('Rust filters active score programs and preserves the current program',()=>{
  const result=scoreMyCourses({
    currentId:'course-a',
    scores:{'course-b':10,'course-c':0,'course-d':-2},
    courses:[
      {id:'course-a',name:'A',badge:'A'},
      {id:'course-b',name:'B',badge:'B'},
      {id:'course-c',name:'C',badge:'C'},
      {id:'course-d',name:'D',badge:'D'}
    ]
  });
  assert.deepEqual(result.map(course=>course.id),['course-a','course-b']);
  assert.equal(result[0].score,0);
  assert.equal(result[1].score,10);
  assert.equal(result[1].lvl,1);
});



test('Rust advances spaced-theory session queue, one-time repetition and completion counters',()=>{
  const first=gradeTheorySession({
    queue:[{id:'a'},{id:'b'}],done:0,again:[],counts:{1:0,2:0,3:0,4:0},grade:1
  });
  assert.equal(first.card.id,'a');
  assert.deepEqual(first.queue,[{id:'b'},{id:'a'}]);
  assert.equal(first.done,0);
  assert.deepEqual(first.again,['a']);
  assert.equal(first.repeated,1);

  const second=gradeTheorySession({
    queue:first.queue,done:first.done,again:first.again,counts:first.counts,grade:4
  });
  assert.equal(second.card.id,'b');
  assert.equal(second.done,1);
  assert.deepEqual(second.queue,[{id:'a'}]);

  const third=gradeTheorySession({
    queue:second.queue,done:second.done,again:second.again,counts:second.counts,grade:1
  });
  assert.deepEqual(third.queue,[]);
  assert.equal(third.done,2);
  assert.deepEqual(third.again,['a']);
  assert.equal(third.repeated,2);

  const empty=gradeTheorySession({
    queue:[],done:3,again:[],counts:{1:2},grade:1
  });
  assert.equal(empty.done,3);
  assert.equal(empty.counts['1'],2);
  assert.equal(empty.card,null);
});



test('Rust builds the Practicar home view model from study state and browser flags',()=>{
  const model=practiceHomeModel({
    topics:[{title:'Álgebra'}],
    weak:[{title:'Álgebra',weakness:'errors',priority:.9}],
    summary:{retainedNow:.86,retainedIn7:.62},
    theory:{total:12,due:3,fresh:2},
    report:{activeSubjects:1},planCount:1,
    lowHealth:true,guest:false,duelEnabled:true,
    coachBusy:true,cachedPlanText:'• Plan guardado',cachedAiPlan:true,
    localPlanText:'• Plan local'
  });
  assert.equal(model.title,'Refuerza tus puntos débiles');
  assert.equal(model.subtitle,'Hoy toca: Álgebra · y recupera vidas');
  assert.equal(model.active,true);
  assert.equal(model.hasWeaknesses,true);
  assert.equal(model.weak[0].explanation,'Fallas seguido al primer intento');
  assert.equal(model.weak[0].icon,'🎯');
  assert.equal(model.planText,'• Plan guardado');
  assert.equal(model.showRetention,true);
  assert.equal(model.retainedNow,.86);
  assert.equal(model.retainedIn7,.62);
  assert.equal(model.theoryDue,3);
  assert.equal(model.coachBusy,true);
  assert.equal(model.aiPlan,true);

  const active=practiceHomeModel({
    topics:[{title:'A'}],weak:[],summary:{retainedNow:null},
    theory:{total:0,due:0,fresh:0},report:{activeSubjects:1},
    planCount:1,localPlanText:'• Plan local'
  });
  assert.equal(active.title,'¡Vas muy bien!');
  assert.equal(active.subtitle,'No detectamos puntos débiles. Haz un repaso rápido.');
  assert.equal(active.planText,'• Plan local');
  assert.equal(active.showRetention,false);

  const empty=practiceHomeModel({
    topics:[],weak:[],summary:{},theory:{},
    report:{activeSubjects:0},planCount:0,
    localPlanText:'Este texto no debe mostrarse'
  });
  assert.equal(empty.title,'Aún no hay nada que reforzar');
  assert.equal(empty.subtitle,'Completa una lección en Aprender y vuelve aquí');
  assert.equal(empty.active,false);
  assert.equal(empty.planText,'');
});



test('Rust prepares exercise identifiers and interleaves challenge items without changing regular order',()=>{
  const result=prepareLessonSession({
    lessonId:'lesson-x',
    randomSeed:.6,
    exercises:[
      {q:'regular-a',t:'mc'},
      {q:'special',t:'challenge',challengeKind:'bonus',challengeId:'extra'},
      {q:'regular-b',t:'type'},
      {q:'regular-c',t:'mc'}
    ]
  });
  const regular=result.filter(item=>!item.challengeKind);
  assert.deepEqual(regular.map(item=>item.q),['regular-a','regular-b','regular-c']);
  const special=result.find(item=>item.q==='special');
  assert.equal(special._lessonId,'lesson-x');
  assert.equal(special._exerciseIndex,1);
  assert.equal(special._exerciseId,'lesson-x:extra');

  const explicit=prepareLessonSession({
    lessonId:'lesson-a',
    randomSeed:.4,
    exercises:[
      {q:'first',t:'mc'},
      {q:'second',t:'type',challengeId:'challenge-2',
        _lessonId:'lesson-b',_exerciseIndex:9,_exerciseId:'custom-id'}
    ]
  });
  const first=explicit.find(item=>item.q==='first');
  const second=explicit.find(item=>item.q==='second');
  assert.equal(first._lessonId,'lesson-a');
  assert.equal(first._exerciseIndex,0);
  assert.equal(first._exerciseId,'lesson-a:0');
  assert.equal(second._lessonId,'lesson-b');
  assert.equal(second._exerciseIndex,9);
  assert.equal(second._exerciseId,'custom-id');
});



test('Rust adapts all initial lesson slots using their matching lesson pools',()=>{
  const result=tuneLessonExercises({
    lessonId:'lesson-a',level:2,randomSeeds:[.2,.8],
    session:[
      {q:'old-a',t:'mc',_lessonId:'lesson-a'},
      {q:'old-b',t:'type',_lessonId:'lesson-b'}
    ],
    pools:{
      'lesson-a':[{q:'old-a',t:'mc'},{q:'new-a',t:'mc'}],
      'lesson-b':[{q:'old-b',t:'type'},{q:'new-b',t:'type'}]
    }
  });
  assert.equal(result[0].q,'new-a');
  assert.equal(result[0]._lessonId,'lesson-a');
  assert.equal(result[0]._exerciseIndex,1);
  assert.equal(result[0]._exerciseId,'lesson-a:1');
  assert.equal(result[1].q,'new-b');
  assert.equal(result[1]._lessonId,'lesson-b');
  assert.equal(result[1]._exerciseIndex,1);
  assert.equal(result[1]._exerciseId,'lesson-b:1');

  const unchanged=tuneLessonExercises({
    lessonId:'lesson-a',level:2,randomSeeds:[.5],
    session:[{q:'current',t:'mc',_lessonId:'lesson-a',_exerciseIndex:7}],
    pools:{'lesson-a':[{q:'current',t:'mc'}]}
  });
  assert.equal(unchanged[0].q,'current');
  assert.equal(unchanged[0]._exerciseIndex,7);
});



test('Rust migrates historical course IDs and redistributes score from completed module lessons',()=>{
  const modules={
    conteo:{units:[{nodes:[{lessons:['c1','c2']},{lessonId:'c1'}]}]},
    'sistemas-numeracion':{units:[{nodes:[{lessons:['n1','n2']}]}]}
  };
  const courses=[{id:'preescolar'},{id:'ingenieria-computacion'},{id:'primaria'}];
  const legacy=migrateCourseState({
    state:{
      cr:'ing',pl:{c1:true,c2:true,n1:true},
      sc:{ing:40,preescolar:5,primaria:1,'ingenieria-computacion':2}
    },modules,courses
  });
  assert.equal(legacy.migrated,true);
  assert.equal(legacy.state.cr,'preescolar');
  assert.equal(legacy.state.sc.preescolar,25);
  assert.equal(legacy.state.sc.primaria,11);
  assert.equal(legacy.state.sc['ingenieria-computacion'],12);
  assert.equal(Object.hasOwn(legacy.state.sc,'ing'),false);

  const calc=migrateCourseState({
    state:{
      cr:'calc',pl:{n1:true,n2:true},
      sc:{'ingenieria-computacion':100,calc:15}
    },modules,courses
  });
  assert.equal(calc.state.cr,'ingenieria-computacion');
  assert.equal(calc.state.sc.primaria,20);
  assert.equal(calc.state.sc['ingenieria-computacion'],95);
  assert.equal(Object.hasOwn(calc.state.sc,'calc'),false);

  const invalid=migrateCourseState({
    state:{cr:'missing',sc:{},pl:{},locale:'es-MX'},modules,courses
  });
  assert.equal(invalid.state.cr,'preescolar');
  assert.equal(invalid.state.locale,'es-MX');
});



test('Rust composes curriculum modules into unit, section and stage metadata',()=>{
  const result=composeCurriculum({
    modules:{
      counting:{id:'conteo',name:'Conteo',units:[
        {id:'c1',title:'Conteo básico'},
        {id:'c2',title:'Conteo avanzado'}
      ]},
      calculus:{id:'calculo',name:'Cálculo',units:[{id:'d1',title:'Derivadas'}]},
      linear:{id:'algebra-lineal',name:'Álgebra Lineal',units:[{id:'l1',title:'Sistemas'}]}
    },
    programs:[
      {id:'preschool',name:'Preescolar',moduleIds:['counting']},
      {id:'engineering',name:'Ingeniería',moduleIds:['calculus','linear'],stages:[
        {n:1,name:'Etapa 1',moduleIds:['calculus']},
        {n:2,name:'Etapa 2',moduleIds:['linear'],about:'Vectores'}
      ]}
    ],
    upcomingPrograms:[{id:'primary',status:'Próximamente'}]
  });
  assert.equal(result.courses[0].units[0].n,1);
  assert.equal(result.courses[0].units[1].section,2);
  assert.equal(result.courses[0].units[0].subjectId,'conteo');
  assert.deepEqual(result.courses[0].plannedModules,[]);
  assert.equal(result.courses[1].units[0].n,1);
  assert.equal(result.courses[1].units[0].etapa,1);
  assert.equal(result.courses[1].units[1].n,1);
  assert.equal(result.courses[1].units[1].etapa,2);
  assert.equal(result.courses[1].units[1].etapaAbout,'Vectores');
  assert.equal(result.programCatalog.length,3);
  assert.deepEqual(result.missingModules,[]);
});



test('Rust loads the program and upcoming-program catalogues from embedded JSON files',()=>{
  const modules={
    conteo:{id:'conteo',name:'Conteo',units:[{id:'counting',title:'Sentido numérico'}]},
    calculo:{id:'calculo',name:'Cálculo',units:[{id:'newton',title:'Derivadas'}]},
    'algebra-superior':{id:'algebra-superior',name:'Álgebra Superior',units:[{id:'logic',title:'Lógica'}]},
    'ingeniero-sociedad':{id:'ingeniero-sociedad',name:'Ingeniería y sociedad',units:[{id:'society',title:'Profesión'}]},
    'geometria-analitica':{id:'geometria-analitica',name:'Geometría Analítica',units:[{id:'geometry',title:'Vectores'}]},
    fisica:{id:'fisica',name:'Física',units:[{id:'physics',title:'Mecánica'}]},
    'programacion-1':{id:'programacion-1',name:'Programación I',units:[{id:'programming',title:'Fundamentos'}]},
    'algebra-lineal':{id:'algebra-lineal',name:'Álgebra Lineal',units:[{id:'linear',title:'Sistemas'}]}
  };
  const catalog=composeCurriculum({modules});
  assert.deepEqual(catalog.courses.map(course=>course.id),['preescolar','ingenieria-computacion']);
  assert.equal(catalog.courses[0].units[0].subjectId,'conteo');
  assert.equal(catalog.courses[1].units[0].n,1);
  assert.equal(catalog.courses[1].units[catalog.courses[1].units.length-1].etapa,2);
  assert.equal(catalog.courses[1].units[catalog.courses[1].units.length-1].etapaName,'Etapa 2');
  assert.equal(catalog.upcomingPrograms.length,6);
  assert.equal(catalog.programCatalog.length,8);
  assert.deepEqual(catalog.missingModules,[]);
});



test('Rust owns shop purchases, equipment, rewards and daily featured rotation',()=>{
  const state={
    g:1000,hp:2,prot:0,mult:0,xp:0,
    own:{},me:{shirt:'#111',acc:0},
    bp:{base:0,prem:false,got:{}},c:{}
  };
  const bought=applyShopAction({
    action:'buy',state,itemId:'gorra',now:1000,maxHp:5
  });
  assert.equal(bought.accepted,true);
  assert.equal(bought.state.g,600);
  assert.equal(bought.state.own.gorra,1);
  assert.equal(bought.item.id,'gorra');

  const equipped=applyShopAction({
    action:'equip',state:bought.state,itemId:'gorra',now:1000,maxHp:5
  });
  assert.equal(equipped.accepted,true);
  assert.equal(equipped.state.me.acc,2);
  assert.equal(equipped.state.me.shirt,'#111');

  const health=applyShopAction({
    action:'hp',state:{g:500,hp:1},now:1000,maxHp:5
  });
  assert.equal(health.accepted,true);
  assert.equal(health.state.hp,5);
  assert.equal(health.state.g,150);

  const premium={
    g:0,hp:1,prot:0,mult:0,xp:500,own:{},me:{},c:{},
    bp:{base:0,prem:true,got:{}}
  };
  const claim=applyShopAction({
    action:'claim',state:premium,claimKey:'p5',now:1000,maxHp:5
  });
  assert.equal(claim.accepted,true);
  assert.equal(claim.state.own.p_halo,1);
  assert.equal(claim.state.bp.got.p5,1);
  assert.equal(claim.reward.id,'p_halo');
  const repeated=applyShopAction({
    action:'claim',state:claim.state,claimKey:'p5',now:1000,maxHp:5
  });
  assert.equal(repeated.accepted,false);
  assert.equal(repeated.reason,'already_claimed');

  const rotation=shopRotation({date:'2027-01-01'});
  assert.equal(rotation.daily.length,6);
  assert.ok(!rotation.daily.includes(rotation.featured));
  assert.deepEqual(rotation,shopRotation({date:'2027-01-01'}));
});



test('Rust builds the battle-pass progress and reward claim states',()=>{
  const view=shopPassView({
    pass:{base:0,prem:true,got:{f1:true,p1:false}},
    xp:250,gems:800
  });
  assert.equal(view.level,2);
  assert.equal(view.levelCount,30);
  assert.equal(view.percent,50);
  assert.equal(view.summary,'50 / 100 EXP para el nivel 3. Ganas EXP con cada lección.');
  assert.equal(view.premium,true);
  assert.equal(view.canBuy,true);
  assert.equal(view.price,500);
  assert.equal(view.rows.length,30);
  assert.equal(view.rows[0].cells[0].state,'got');
  assert.equal(view.rows[0].cells[0].claim,false);
  assert.equal(view.rows[0].cells[1].state,'ready');
  assert.equal(view.rows[0].cells[1].claimKey,'p1');
  assert.equal(view.rows[1].active,true);
  assert.equal(view.rows[2].active,false);

  const complete=shopPassView({
    pass:{base:0,prem:false,got:{}},xp:3000,gems:0
  });
  assert.equal(complete.level,30);
  assert.equal(complete.percent,100);
  assert.equal(complete.summary,'¡Pase completado!');
  assert.equal(complete.canBuy,false);
  assert.equal(complete.rows[29].cells[0].claim,true);
  assert.equal(complete.rows[29].cells[1].state,'wait');
  assert.equal(complete.rows[29].cells[1].mark,'🔒');
});



test('Rust determines shop skin ownership, equip state and availability',()=>{
  const owned=shopItemView({
    itemId:'gorra',state:{g:1000,own:{gorra:1},me:{acc:0}}
  });
  assert.equal(owned.status,'owned');
  assert.equal(owned.owned,true);
  assert.equal(owned.equipped,false);
  assert.equal(owned.disabled,false);
  assert.equal(owned.price,400);

  const equipped=shopItemView({
    itemId:'gorra',state:{g:0,own:{gorra:1},me:{acc:2}}
  });
  assert.equal(equipped.status,'equipped');
  assert.equal(equipped.equipped,true);
  assert.equal(equipped.disabled,true);

  const available=shopItemView({
    itemId:'halo',state:{g:2000,own:{},me:{acc:0}}
  });
  assert.equal(available.status,'buy');
  assert.equal(available.disabled,false);

  const premium=shopItemView({
    itemId:'p_halo',state:{g:5000,own:{},me:{acc:0}}
  });
  assert.equal(premium.status,'pass');
  assert.equal(premium.pass,true);
  assert.equal(shopItemView({
    itemId:'unknown',state:{g:2000,own:{},me:{}}
  }),null);
});



test('Rust builds shop health, unlimited-life, protection and multiplier availability',()=>{
  const active=shopStoreView({
    state:{g:500,hp:2,prot:1,mult:61000,bp:{prem:true}},
    now:1000,maxHp:5
  });
  assert.equal(active.healthFull,false);
  assert.equal(active.healthPrice,350);
  assert.equal(active.healthButtonText,'OBTENER POR');
  assert.equal(active.healthDisabled,false);
  assert.equal(active.infiniteLives,true);
  assert.equal(active.infiniteLivesDisabled,true);
  assert.equal(active.protectionExtra,'1 / 2 EQUIPADOS');
  assert.equal(active.protectionButtonText,'COMPRAR');
  assert.equal(active.protectionDisabled,false);
  assert.equal(active.multiplierActive,true);
  assert.equal(active.multiplierRemaining,60000);
  assert.equal(active.multiplierButtonText,'AÑADIR');

  const exhausted=shopStoreView({
    state:{g:10,hp:5,prot:2,mult:0,bp:{prem:false}},
    now:1000,maxHp:5
  });
  assert.equal(exhausted.healthButtonText,'LLENAS');
  assert.equal(exhausted.healthDisplayPrice,'');
  assert.equal(exhausted.healthDisabled,true);
  assert.equal(exhausted.infiniteLives,false);
  assert.equal(exhausted.protectionButtonText,'EQUIPADO');
  assert.equal(exhausted.protectionDisplayPrice,'');
  assert.equal(exhausted.protectionDisabled,true);
  assert.equal(exhausted.multiplierActive,false);
  assert.equal(exhausted.multiplierDisabled,true);
});



test('Rust ranks clan members by weekly XP while preserving ties',()=>{
  const ranked=clanMemberRanking({members:[
    {id:'first',xp:10},{id:'top-a',xp:30},{id:'top-b',xp:30},{id:'zero',xp:0}
  ]});
  assert.deepEqual(ranked.map(member=>member.id),['top-a','top-b','first','zero']);
  assert.deepEqual(ranked.map(member=>member.rank),[1,2,3,4]);
  assert.deepEqual(clanMemberRanking({members:[]}),[]);
});



test('Rust prepares league-group rows by filtering blocks and synchronizing weekly XP',()=>{
  const model=leagueGroupModel({
    group:{promote:4,demote:2,members:[
      {id:'a',name:'Ana',xp:30,me:false},
      {id:'blocked',name:'Blocked',xp:40,me:false},
      {id:'me',name:'Yo',xp:10,me:true},
      {id:'b',name:'Beto',xp:20,me:false}
    ]},
    blockedIds:['blocked'],weeklyXp:15
  });
  assert.deepEqual(model.rows.map(row=>row.id),['a','me','b']);
  assert.equal(model.rows[1].xp,15);
  assert.equal(model.promote,4);
  assert.equal(model.demote,2);
  const fallback=leagueGroupModel({group:null,blockedIds:[],weeklyXp:70});
  assert.deepEqual(fallback.rows,[{id:'me',n:'Tú',xp:70,me:true}]);
  assert.equal(fallback.promote,5);
  assert.equal(fallback.demote,3);
});



test('Rust builds global/country ranking medals and the player cut row',()=>{
  const model=leagueBoardModel({
    board:{
      rows:[
        {p:{id:'a',name:'A',me:false,country:'MX'},rank:1,val:900},
        {p:{id:'b',name:'B',me:false,country:'ES'},rank:2,val:800},
        {p:{id:'c',name:'C',me:false,country:'CO'},rank:3,val:700},
        {p:{id:'d',name:'D',me:true,country:'MX'},rank:4,val:600}
      ],
      me:{rank:4,xp:600,capped:true},error:false,hasMore:true
    }
  });
  assert.deepEqual(model.rows.map(row=>row.medal),['🥇','🥈','🥉','']);
  assert.equal(model.rows[3].rank,4);
  assert.equal(model.hasRank,true);
  assert.equal(model.capped,true);
  assert.equal(model.cut,false);
  assert.equal(model.hasMore,true);

  const cut=leagueBoardModel({
    board:{rows:[{p:{id:'a',name:'A',me:false},rank:1,val:900}],
      me:{rank:72,xp:320,capped:false},error:false,hasMore:true}
  });
  assert.equal(cut.cut,true);
  assert.equal(cut.cutRow.id,'me');
  assert.equal(cut.cutRow.rank,72);
  assert.equal(cut.cutRow.value,320);

  const missing=leagueBoardModel({
    board:{rows:[],me:{rank:0,xp:0},error:false,hasMore:false}
  });
  assert.equal(missing.cut,false);
  assert.equal(missing.cutRow,null);
});

