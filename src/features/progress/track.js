// Punto único donde se registra el progreso del jugador: actualiza contadores y dispara
// desafíos del día/mes y logros. lesson.js, main.js y el tutor solo llaman a estas funciones.
import {st,save,today,monthKey} from '../../core/store.js';
import {isMuted} from '../../core/audio.js';
import {syncQuests} from '../challenges/engine.js';
import {evaluate} from '../achievements/engine.js';
import {rankings} from '../leagues/leagues.js';
import {trackProgress as trackProgressWasm} from '../../wasm/client-logic.js';

const inc=(k,n=1,o=st.c)=>{o[k]=(o[k]||0)+n};
const both=(k,n=1)=>{inc(k,n);inc(k,n,st.dc)};
const peak=(k,v)=>{st.c[k]=Math.max(st.c[k]||0,v)};
const settle=ctx=>{syncQuests();evaluate(ctx);save()};
const update=(action,fields={})=>{
  const result=trackProgressWasm({
    state:{c:st.c,dc:st.dc,cmb:st.cmb,la:st.la,seen:st.seen},
    ...fields,action
  });
  Object.assign(st,result.state);
  return result;
};

export const track={
  time(ms){update('time',{ms});settle()},   // tiempo activo (máx. 90 s entre acciones)
  right({type,tries,ms}){
    const result=update('right',{type,tries,ms});
    settle();return result.result;
  },
  wrong({hp}){update('wrong',{hp});settle()},
  quit(){update('quit');settle()},
  ask(){update('ask');settle()},
  lesson(o){
    const now=new Date(),h=now.getHours(),newDay=st.last!==today;
    {const a=st.act||(st.act={});a[today]=1;const k=Object.keys(a);if(k.length>60)delete a[k[0]]}   // días con actividad (semana de la racha)
    both('les');if(o.practice){both('prac');if(o.hpBefore<5)inc('refill');if(!o.hpBefore)inc('revive')}else inc('path');
    if(o.perfect){both('perf');st.c.ps=(st.c.ps||0)+1;peak('bps',st.c.ps);if(o.ms<30000)inc('sprint')}else st.c.ps=0;
    if(o.flash)inc('flash');
    if(!o.practice&&st.hp===1)inc('thread');
    if(isMuted())inc('muted');
    if(o.bonus)both('bonus',o.bonus);
    if(h>=4&&h<7)inc('dawn');if(h>=23||h<4)inc('night');
    if(newDay){
      const gap=st.last?Math.round((Date.parse(today)-Date.parse(st.last))/864e5):0;
      if(gap>=7)inc('back7');if(gap>=30)inc('back30');
      st.s++;st.bs=Math.max(st.bs||0,st.s);st.last=today;inc('days');
      if([0,6].includes(now.getDay()))inc('wknd');
    }
    if(st.cw!==st.wid){st.cw=st.wid;inc('wkc')}
    const mk=monthKey(now);if(st.cm!==mk){st.cm=mk;inc('mo')}
    peak('bd',st.xt);peak('bw',st.wk);peak('bl',st.dc.les||0);
    const idx=rankings().findIndex(r=>r.me);st.wr[st.wid]=Math.min(st.wr[st.wid]??99,idx);
    settle({ev:'lesson',now,ms:o.ms,hp:st.hp,practice:o.practice});
  },
  view(v){if(update('view',{view:v}).changed)settle()},
  mute(){update('mute');settle()},
  poke(k){update('poke',{key:k});settle()},
  claimed(){update('claimed');settle()},
  sync(){update('sync');settle()}
};
