import test from 'node:test';
import assert from 'node:assert/strict';
import {st} from './src/core/store.js';
import {ACH} from './src/data/achievements.js';
import {evaluate,isDone} from './src/features/achievements/engine.js';
import {achievementCondition,achievementStats} from './src/wasm/client-logic.js';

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
