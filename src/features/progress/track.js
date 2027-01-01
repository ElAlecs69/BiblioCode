// Punto único donde se registra el progreso del jugador: actualiza contadores y dispara
// desafíos del día/mes y logros. lesson.js, main.js y el tutor solo llaman a estas funciones.
import {st,save,today,monthKey} from '../../core/store.js';
import {isMuted} from '../../core/audio.js';
import {syncQuests} from '../challenges/engine.js';
import {evaluate} from '../achievements/engine.js';
import {rankings} from '../leagues/leagues.js';
import {trackProgress as trackProgressWasm} from '../../wasm/client-logic.js';

const settle=ctx=>{syncQuests();evaluate(ctx);save()};
export const applyRustProgressState=state=>{Object.assign(st,state||{});settle()};
const update=(action,fields={})=>{
  const result=trackProgressWasm({
    state:{c:st.c,dc:st.dc,cmb:st.cmb,la:st.la,seen:st.seen,s:st.s,bs:st.bs,last:st.last,cw:st.cw,wid:st.wid,cm:st.cm,act:st.act,wr:st.wr},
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
    update('lesson_counters',{
      practice:o.practice,
      hpBefore:o.hpBefore,
      perfect:o.perfect,
      ms:o.ms,
      flash:o.flash,
      hp:st.hp,
      muted:isMuted(),
      bonus:o.bonus,
      hour:h
    });
    const gapDays=st.last?Math.round((Date.parse(today)-Date.parse(st.last))/864e5):0;
    update('lesson_calendar',{
      newDay,
      gapDays,
      today,
      weekend:[0,6].includes(now.getDay()),
      weekId:st.wid,
      monthKey:monthKey(now),
      xt:st.xt,
      wk:st.wk,
      dailyLessons:st.dc.les||0
    });
    update('lesson_activity',{
      today,
      activityKeys:Object.keys(st.act||{}),
      weekId:st.wid,
      rank:rankings().findIndex(r=>r.me)
    });
    settle({ev:'lesson',now,ms:o.ms,hp:st.hp,practice:o.practice});
  },
  view(v){if(update('view',{view:v}).changed)settle()},
  mute(){update('mute');settle()},
  poke(k){update('poke',{key:k});settle()},
  claimed(){update('claimed');settle()},
  sync(){update('sync');settle()}
};
