import {mountNotebook} from './notebook.js';
let resetNotebook;
import {adapt,tune} from './adaptive.js';
// Lecciones en modo aventura. Este archivo conserva TODA la lógica (XP, combo, vidas, desafíos, logros, resumen);
// el juego en sí (personaje, enemigos, jefe) está en src/game/. Cada vista recibe un `ctl` con lo que necesita.
import {$} from '../../core/dom.js';
import {P} from '../../core/prefs.js';
import {st,save,MAX_HP,infinite,dkey} from '../../core/store.js';
import {sfx} from '../../core/audio.js';
import {music} from '../../core/music.js';
import {lessons} from '../../data/exercises.js';
import {prefetchExerciseTranslations} from '../../i18n/lesson-content.js';
import {locate,course} from '../../data/course.js';
import {confetti} from '../../ui/effects.js';
import {track,applyRustProgressState} from '../progress/track.js';
import {recordAttempt,recordLessonCompleted} from '../../services/learning-analytics.js';
import {startSummary,advance} from './summary.js';
import {todaysQuests} from '../challenges/engine.js';
import {me} from '../profile/profile.js';
import {mountRun} from '../../game/run.js';
import {mountBoss} from '../../game/boss.js';
import {bullSvg} from '../../ui/mascot.js';
import {LESSON_SCORE} from '../score/score.js';
import {toast} from '../../ui/toast.js';
import {reportWarLesson} from '../../services/clan-extras.js';
import {interleaveChallenges} from './challenge-order.js';
import {aggregateLessonCompletion,gradeLessonAnswer,settleLesson} from '../../wasm/client-logic.js';

let close,S,view;   // S = sesión en curso · view = juego montado

// Los retos se intercalan sin alterar el orden relativo de las preguntas ordinarias.
const cur=()=>S.ex[S.i];
const inf=()=>infinite();   // el Pase Élite da vidas ilimitadas (también en los jefes)
const tick=()=>{const n=Date.now();track.time(n-S.tl);S.tl=n}; // tiempo activo para desafíos y logros
export const context=()=>{const e=cur()||{};return {ex:e,tries:S?.tries||0,lessonId:e._lessonId||S?.id,sessionId:S?.sessionId};};
const qOpen=()=>!$('qd').classList.contains('hide');
const unmount=()=>{view?.destroy();view=null};

export function openLesson(id,o={}){
  unmount();
  const n=Date.now(),loc=locate(id),unit=loc?.unit||course.units[0],boss=loc?.node.kind==='boss';
  const source=o.exerciseSet?.length?o.exerciseSet:lessons[id]||[];
  const identified=source.map((e,i)=>{const lessonId=e._lessonId||id,index=e._exerciseIndex??i;return {...e,_lessonId:lessonId,_exerciseIndex:index,_exerciseId:e._exerciseId||`${lessonId}:${e.challengeId||index}`}});
  const prepared=interleaveChallenges(identified);
  const sessionId=globalThis.crypto?.randomUUID?.()||`session-${n}-${Math.random().toString(36).slice(2)}`;
  st.la=0;S={bad:new Set(),lock:0,q0:todaysQuests().map(q=>q.v),id,sessionId,practice:!!o.practice,boss:boss&&!o.practice,ex:prepared,seen:new Set(),lessonResponseTime:new Map(),i:0,gain:0,bonus:0,first:0,fast:0,tries:0,val:null,t0:n,tl:n,te:n};
  tune(S);
  (resetNotebook??=mountNotebook($('lesson')))();
  const L=$('lesson');L.classList.remove('hide','fadein');void L.offsetWidth;L.classList.add('fadein');
  $('tutor').classList.remove('open');L.classList.toggle('noai',S.boss);   // en el jefe final no hay tutor IA
  const ctl={ex:S.ex,n:S.ex.length,unit,world:unit.world,sights:unit.sights,boss:unit.boss,me:me(),paused:qOpen,hp:()=>st.hp,
    focus(i){S.i=i;S.tries=0;S.lock=0;S.val=null;S.te=Date.now();$('tutor').classList.remove('open');document.dispatchEvent(new CustomEvent('exercise:change'))},
    retry(){S.lock=0},
    advance(){},
    skip,
    grade,
    hurt(){if(S.practice)return null;if(!inf()){st.hp=Math.max(0,st.hp-1);save()}return st.hp},
    win:fin,
    dead(){tick();track.quit();unmount();$('lesson').classList.add('hide');close(false)}};
  view=(boss?mountBoss:mountRun)($('run'),ctl);
  // Con la primera pregunta ya pedida, el resto de la sesión se traduce en segundo plano para que no haya esperas.
  if(document.documentElement.lang!=='es'){const sid=sessionId;setTimeout(()=>{if(S?.sessionId===sid)prefetchExerciseTranslations(prepared.slice(1),{shouldStop:()=>S?.sessionId!==sid}).catch(()=>{})},1500)}
}

// Saltar pregunta: la ranura i se llena con otra pregunta al azar. Primero de la misma unidad, luego del mismo curso y, si
// ya no queda ninguna sin ver, de cualquiera (menos la actual). La ranura no cuenta como completada hasta que se acierte una.
function skip(i){
  const loc=locate(S.id),ids=u=>u.nodes.flatMap(n=>n.lessons||[n.lessonId]),all=Object.keys(lessons),
    cur=S.ex[i];S.seen.add(cur.q);
  const used=new Set([...S.seen,...S.ex.map(e=>e.q)]),pick=(list,strict)=>list.flatMap(k=>(lessons[k]||[]).map((e,index)=>({...e,_lessonId:k,_exerciseIndex:index,_exerciseId:`${k}:${index}`}))).filter(e=>!used.has(e.q)&&(!strict||e.t==='type'));
  const practiceIds=[...new Set(S.ex.map(e=>e._lessonId||S.id))];
  const tiers=S.practice?[practiceIds]:[loc?ids(loc.unit):[],loc?loc.course.units.flatMap(ids):[],all];
  let c=[];for(const t of tiers){c=pick(t,S.boss);if(!c.length)c=pick(t,false);if(c.length)break}
  if(!c.length){const fallbackKeys=S.practice?practiceIds:all;c=fallbackKeys.flatMap(k=>(lessons[k]||[]).map((e,index)=>({...e,_lessonId:k,_exerciseIndex:index,_exerciseId:`${k}:${index}`}))).filter(e=>e.q!==cur.q)}
  if(!c.length)return cur;
  const nx=c[Math.random()*c.length|0];S.ex[i]=nx;S.lock=0;S.tries=0;S.val=null;S.te=Date.now();
  document.dispatchEvent(new CustomEvent('exercise:change'));return nx;
}

// Califica una respuesta: contabiliza XP, combo, vidas y progreso. Devuelve null si ya se contó (evita doble cómputo).
function grade(i,val){
  if(S.lock)return null;
  const e=S.ex[i],ms=Date.now()-S.te;
  const effect=gradeLessonAnswer({
    exercise:e,value:val,tries:S.tries,ms,
    practice:S.practice,infinite:inf(),
    state:{
      hp:st.hp,g:st.g,c:st.c,dc:st.dc,cmb:st.cmb,la:st.la,
      seen:st.seen,s:st.s,bs:st.bs,last:st.last,cw:st.cw,
      wid:st.wid,cm:st.cm,act:st.act,wr:st.wr
    }
  });
  if(!effect.accepted)return null;
  S.lock=1;
  tick();
  const lessonId=e._lessonId||S.id,loc=locate(lessonId);
  const accumulated=S.lessonResponseTime.get(lessonId)||0;
  S.lessonResponseTime.set(lessonId,accumulated+ms);
  recordAttempt({
    courseId:loc?.course?.id||course.id,
    unitId:loc?.unit?.id,unitNumber:loc?.unit?.n,
    sectionId:loc?.unit?.id,sectionNumber:loc?.unit?.section,
    sectionTitle:loc?.unit?.title,subjectId:loc?.unit?.subjectId,
    lessonId,sessionId:S.sessionId,
    exerciseId:e._exerciseId||`${lessonId}:${e._exerciseIndex??i}`,
    correct:effect.good,attemptNo:S.tries+1,responseMs:ms,
    mode:S.practice?'practice':'lesson',type:e.t
  });
  applyRustProgressState(effect.state);
  if(effect.good){
    adapt(S,i,true,ms,inf()||S.practice?5:st.hp);
    S.gain+=effect.gain;S.bonus+=effect.bonus;
    if(effect.firstTry){S.first++;if(effect.fast)S.fast++}
    sfx.ok();
    return {good:1,g:effect.gain,bonus:effect.bonus,combo:effect.combo,why:e.why};
  }
  S.tries=effect.tries;
  S.bad.add(i);S.te=Date.now();
  adapt(S,i,false,ms,inf()||S.practice?5:st.hp);
  sfx.no();
  return {good:0,hp:effect.hp,tries:S.tries,hint:effect.hint};
}
function fin(){
  const n=S.ex.length,perfect=!S.bad.size,hpBefore=st.hp,s0=st.s;let sc=null;
  tick();unmount();
  const activeCourse=locate(S.id)?.course||course;
  const settlement=settleLesson({
    state:{
      xp:st.xp,wk:st.wk,xt:st.xt,xh:st.xh,g:st.g,c:st.c,hp:st.hp,
      pl:st.pl,sc:st.sc,ls:st.ls,pf:st.pf
    },
    gain:S.gain,
    boss:S.boss,
    multiplier:Date.now()<(st.mult||0),
    practice:S.practice,
    perfect,
    lessonId:S.id,
    courseId:activeCourse.id,
    lessonScore:LESSON_SCORE,
    day:dkey(),
    maxHp:MAX_HP
  });
  S.gain=settlement.earnedXp;
  Object.assign(st,settlement.patch);
  if(!S.practice){
    reportWarLesson(S.sessionId,S.id);
    sc={
      name:activeCourse.name,badge:activeCourse.badge,
      from:settlement.score.before,to:settlement.score.value,
      up:settlement.score.after>settlement.score.before
    };
  }
  // En un repaso de materia puede haber ejercicios de varias lecciones. Cada grupo
  // se registra en su lección real; Practicar los agrega después por materia completa.
  const completionGroups=aggregateLessonCompletion({
    exercises:S.ex,
    bad:[...S.bad],
    lessonId:S.id,
    durationMs:Object.fromEntries(S.lessonResponseTime)
  });
  for(const group of completionGroups){
    const completedLessonId=group.lessonId;
    const completedLoc=locate(completedLessonId);
    recordLessonCompleted({courseId:completedLoc?.course?.id||course.id,unitId:completedLoc?.unit?.id,unitNumber:completedLoc?.unit?.n,sectionId:completedLoc?.unit?.id,sectionNumber:completedLoc?.unit?.section,sectionTitle:completedLoc?.unit?.title,subjectId:completedLoc?.unit?.subjectId,lessonId:completedLessonId,sessionId:S.sessionId,questionCount:group.count,firstTryCorrect:group.firstTryCorrect,accuracy:Math.round(group.firstTryCorrect/Math.max(1,group.count)*100),durationMs:group.durationMs,mode:S.practice?'practice':'lesson'});
  }
  track.lesson({id:S.id,practice:S.practice,perfect,flash:S.fast===n,bonus:S.bonus,ms:Date.now()-S.t0,hpBefore}); // racha, contadores, desafíos y logros; guarda
  $('lesson').classList.add('hide');$('done').classList.remove('hide');
  startSummary({quests:todaysQuests().some((q,k)=>q.v>S.q0[k]),gain:S.gain,acc:Math.round((n-S.bad.size)/n*100),gems:5+n*2+(S.boss?10:0),practice:S.practice,streak:st.s,streak0:s0,sc});
  sfx.win();confetti();
}
export function initLesson({onClose}){
  close=onClose;$('qmas').innerHTML=bullSvg('worried',120,110);
  // Diálogo de salida / pausa: con la ✕ avisa de que se pierde el progreso; con Esc es una pausa (juego y música detenidos).
  const QT='¡Espera, no te vayas! Perderás tu progreso si te rindes ahora';
  const dlg=(open,pause=false)=>{$('qt').textContent=pause?'⏸ Juego en pausa':QT;$('qstay').textContent=pause?'Continuar':'Sigue aprendiendo';
    $('qd').classList.toggle('hide',!open);open?music.pause():music.resume();if(open)$('qstay').focus()};
  $('run').addEventListener('click',e=>{if(e.target.closest('[data-r="quit"]'))dlg(true)});
  $('qstay').onclick=()=>dlg(false);
  $('qend').onclick=()=>{dlg(false);unmount();$('lesson').classList.add('hide');tick();track.quit();onClose(false)};
  document.addEventListener('keydown',e=>{if(e.key!=='Escape'||e.repeat)return;
    if(qOpen())return dlg(false);
    if(view&&!$('lesson').classList.contains('hide')){e.preventDefault();dlg(true,true)}});
  $('again').onclick=()=>{if(advance()){$('done').classList.add('hide');onClose(true)}};
}
