import test from 'node:test';
import assert from 'node:assert/strict';
import {st} from './src/core/store.js';
import {ACH} from './src/data/achievements.js';
import {evaluate,isDone} from './src/features/achievements/engine.js';
import {achievementCondition,achievementStats,achievementStatus,filterAchievements} from './src/wasm/client-logic.js';

test('Rust aggregates the achievement counters and league-week statistics',()=>{
  const stats=achievementStats({
    state:{
      eggs:{one:true,two:true},
      c:{les:4,gem:12,sec:125},
      xp:900,
      bs:8,
      s:5,
      wr:{weekA:0,weekB:2,weekC:3,weekD:5},
      ach:{first:1,second:2}
    },
    leagueIndex:3
  });
  assert.equal(stats.egg,2);
  assert.equal(stats.les,4);
  assert.equal(stats.xp,900);
  assert.equal(stats.bs,8);
  assert.equal(stats.top5,3);
  assert.equal(stats.top3,2);
  assert.equal(stats.top1,1);
  assert.equal(stats.gem,12);
  assert.equal(stats.min,2);
  assert.equal(stats.ach,2);
  assert.equal(stats.lg,3);
});

test('Rust filters and orders achievements with accent-insensitive search and secret hiding',()=>{
  const catalog=[
    {id:'alpha',cat:'lessons',d:2,key:'les',n:10,name:'Árbol',desc:'Completa lecciones'},
    {id:'beta',cat:'xp',d:0,key:'xp',n:20,name:'Rayo',desc:'Gana experiencia'},
    {id:'secret',cat:'secret',d:5,secret:true,key:'xp',n:1,name:'Manzana',desc:'Secreto'}
  ];
  const input={
    catalog,unlocked:{},stats:{les:8,xp:12},
    filters:{cat:'all',diff:-1,status:'all',sort:'close',q:''}
  };
  assert.deepEqual(filterAchievements(input).map(achievement=>achievement.id),['alpha','beta']);
  input.filters.q='arbol';
  assert.deepEqual(filterAchievements(input).map(achievement=>achievement.id),['alpha']);
  input.filters.q='manzana';
  assert.deepEqual(filterAchievements(input),[]);
  input.unlocked.secret=3000;
  input.filters.sort='cat';
  assert.deepEqual(filterAchievements(input).map(achievement=>achievement.id),['secret']);
});

test('Rust evaluates special achievement rules using local date fields',()=>{
  const original=structuredClone(st);
  try{
    Object.assign(st,{c:{t_mc:1,t_type:50,t_order:1,t_slide:1},seen:{practice:1}});
    const multiType=ACH.find(achievement=>achievement.id==='ty_all');
    const piDay=ACH.find(achievement=>achievement.id==='s_pi');
    const midnight=ACH.find(achievement=>achievement.id==='s_zero');
    assert.ok(isDone(multiType,{}));
    assert.ok(isDone(piDay,{ev:'lesson',now:new Date(2025,2,14,12)}));
    assert.ok(!isDone(piDay,{ev:'lesson',now:new Date(2025,2,15,12)}));
    assert.ok(isDone(midnight,{ev:'lesson',now:new Date(2025,0,1,0,9)}));
    assert.ok(!isDone(midnight,{ev:'lesson',now:new Date(2025,0,1,0,10)}));
    assert.equal(achievementCondition({
      rule:{path:'ach',keysGte:'allButOne'},
      state:{ach:{one:1,two:1}},
      achievementCount:3
    }),true);
  }finally{
    Object.assign(st,original);
  }
});

test('achievement evaluation sees gems granted earlier in the same catalog pass',()=>{
  const original=structuredClone(st);
  const oldDocument=globalThis.document;
  const oldCustomEvent=globalThis.CustomEvent;
  globalThis.document={dispatchEvent(){}};
  globalThis.CustomEvent=class CustomEvent {
    constructor(type,options){this.type=type;this.detail=options?.detail}
  };
  try{
    Object.assign(st,{
      xp:10,g:0,s:0,bs:0,ach:{},eggs:{},wr:{},seen:{},dc:{},
      dq:{done:{},got:{}},
      c:Object.fromEntries([...new Set([...Object.keys(st.c),'gem'])].map(key=>[key,0]))
    });
    st.c.gem=9;
    const unlocked=evaluate();
    assert.ok(unlocked.some(achievement=>achievement.id==='xp_10'));
    assert.ok(unlocked.some(achievement=>achievement.id==='gem_10'));
    assert.equal(st.c.gem,19);
  }finally{
    Object.assign(st,original);
    if(oldDocument===undefined)delete globalThis.document;
    else globalThis.document=oldDocument;
    if(oldCustomEvent===undefined)delete globalThis.CustomEvent;
    else globalThis.CustomEvent=oldCustomEvent;
  }
});


test('Rust calculates achievement value, completion condition and numeric progress together',()=>{
  const partial=achievementStatus({
    achievement:{key:'les',n:10},stats:{les:8},state:{},context:{}
  });
  assert.equal(partial.value,8);
  assert.equal(partial.done,false);
  assert.deepEqual(partial.progress,{v:8,n:10});

  const completed=achievementStatus({
    achievement:{key:'xp',n:20},stats:{xp:25},state:{},context:{}
  });
  assert.equal(completed.value,25);
  assert.equal(completed.done,true);
  assert.deepEqual(completed.progress,{v:20,n:20});

  const special=achievementStatus({
    achievement:{key:'les',n:10,rule:{path:'ach',keysGte:'allButOne'}},
    stats:{les:8},state:{ach:{one:1,two:1}},context:{},achievementCount:3
  });
  assert.equal(special.done,true);
  assert.deepEqual(special.progress,{v:8,n:10});
});

