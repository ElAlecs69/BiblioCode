import test from 'node:test';
import assert from 'node:assert/strict';

const storage=new Map();
globalThis.localStorage={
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
const {track}=await import('./src/features/progress/track.js');

test('Rust records lesson-specific counters, streak rewards and time-of-day bonuses',()=>{
  const previous=structuredClone(st);
  try{
    Object.assign(st,{
      c:{ps:2},dc:{},cmb:0,la:0,seen:{},
      hp:1,act:{},last:new Date(Date.now()-31*864e5).toDateString(),s:0,bs:0,wid:'week-test',cw:null,cm:'2000-01',
      wr:{},xt:120,wk:45
    });
    track.lesson({practice:true,hpBefore:0,perfect:true,ms:12000,flash:true,bonus:3});

    assert.equal(st.c.les,1);
    assert.equal(st.dc.les,1);
    assert.equal(st.c.prac,1);
    assert.equal(st.dc.prac,1);
    assert.equal(st.c.refill,1);
    assert.equal(st.c.revive,1);
    assert.equal(st.c.perf,1);
    assert.equal(st.dc.perf,1);
    assert.equal(st.c.ps,3);
    assert.equal(st.c.bps,3);
    assert.equal(st.c.sprint,1);
    assert.equal(st.c.flash,1);
    assert.equal(st.c.bonus,3);
    assert.equal(st.dc.bonus,3);
    assert.equal(st.c.back7,1);
    assert.equal(st.c.back30,1);
    assert.equal(st.c.days,1);
    assert.equal(st.s,1);
    assert.equal(st.bs,1);
    assert.equal(st.last,new Date().toDateString());
    assert.equal(st.c.wkc,1);
    assert.equal(st.c.mo,1);
    assert.equal(st.c.bd,120);
    assert.equal(st.c.bw,45);
    assert.equal(st.c.bl,1);
    assert.equal(st.act[new Date().toDateString()],1);
    assert.equal(st.wr['week-test'],0);

    track.lesson({practice:false,hpBefore:5,perfect:false,ms:40000});
    assert.equal(st.s,1);
    assert.equal(st.c.days,1);
    assert.equal(st.c.wkc,1);
    assert.equal(st.c.mo,1);
    assert.equal(st.c.bps,3);
  }finally{
    Object.assign(st,previous);
  }
});

test('Rust updates progress counters used by answer, time, tutor, and view events',()=>{
  const previous=structuredClone(st);
  try{
    Object.assign(st,{
      c:{},dc:{},cmb:0,la:0,seen:{},ach:{},eggs:{},wr:{},xp:0,xt:0,
      dq:{done:{},got:{}},mc:{n:0,goal:100,done:0}
    });
    assert.deepEqual(track.right({type:'mc',tries:0,ms:1000}),{bonus:0,combo:1});
    assert.deepEqual(track.right({type:'mc',tries:0,ms:1000}),{bonus:0,combo:2});
    assert.deepEqual(track.right({type:'mc',tries:0,ms:1000}),{bonus:3,combo:3});
    track.right({type:'type',tries:3,ms:1000});
    track.wrong({hp:0});
    track.ask();
    track.time(100000);
    track.view('practice');
    track.view('practice');

    assert.equal(st.c.ok,4);
    assert.equal(st.c.t_mc,3);
    assert.equal(st.c.t_type,1);
    assert.equal(st.c.ft,3);
    assert.equal(st.c.retry,1);
    assert.equal(st.c.stub,1);
    assert.equal(st.c.fast,3);
    assert.equal(st.c.blink,3);
    assert.equal(st.c.bad,1);
    assert.equal(st.c.zero,1);
    assert.equal(st.c.ai,1);
    assert.equal(st.c.sec,90);
    assert.equal(st.dc.sec,90);
    assert.equal(st.dc.ai,1);
    assert.equal(st.la,1);
    assert.equal(st.cmb,0);
    assert.equal(st.seen.practice,1);
  }finally{
    Object.assign(st,previous);
  }
});
