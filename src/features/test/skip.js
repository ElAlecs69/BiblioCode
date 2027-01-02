// Saltar a una sección aprobando una prueba. Solo se ofrece en la primera lección de cada sección bloqueada (botón «¿SALTAR AQUÍ?»).
// Al aprobar, todo lo anterior queda completado y da el score de siempre (LESSON_SCORE c/u), pero NO da EXP ni gemas.
// Durante la prueba no hay tutor IA ni se gastan vidas.
import {lessons} from '../../data/exercises.js';
import {st,save} from '../../core/store.js';
import {scoreOf,LESSON_SCORE} from '../score/score.js';
import {runQuiz} from './quiz.js';
import {bullSvg} from '../../ui/mascot.js';
import {pickQuestions,renderSkipIntro,sectionSkipProgressPlan,markLessonsDone,evaluateSkipLog} from '../../wasm/client-logic.js';
export const ids=n=>n.lessons||[n.lessonId];
export const nodeQs=n=>ids(n).flatMap(i=>lessons[i]||[]);
export const unitQs=u=>u.nodes.filter(n=>n.kind!=='intro'&&n.kind!=='boss').flatMap(nodeQs);
export const pick=(qs,k)=>pickQuestions(qs,k);
// Marca lecciones como hechas y suma su score. Devuelve los datos para la animación de score.
export function markDone(lessonIds,course){
  const before=scoreOf(course.id);
  const result=markLessonsDone({
    state:{pl:st.pl},
    lessonIds,
    score:before,
    lessonScore:LESSON_SCORE
  });
  st.pl=result.pl;
  st.sc[course.id]=result.score;
  save();
  return {name:course.name,badge:course.badge,from:before,to:result.score,up:result.after>result.before};
}
// N preguntas al azar; se aprueba con a lo sumo `maxWrong` errores. onDone(sc|null): sc = datos de score si aprobó.
export function skipTest({title,qs,list:given,course,lessonIds,N=4,maxWrong=1,okText,onDone}){
  const list=given||pick(qs,N);
  if(!list.length)return onDone(markDone(lessonIds,course));
  const evaluate=log=>evaluateSkipLog({log,total:list.length,maxWrong});
  runQuiz({title,total:list.length,
    next:log=>{const state=evaluate(log);return state.canContinue?{e:list[state.answered]}:null},
    onEnd:(log,finish)=>{const state=evaluate(log);
      if(state.passed){const sc=markDone(lessonIds,course);finish({mood:'happy',title:'¡Prueba superada!',text:okText||`Respondiste bien ${state.correct} de ${list.length}. ¡Contenido saltado!`,onClose:()=>onDone(sc)})}
      else finish({mood:'worried',title:'Todavía no',text:`Fallaste ${state.wrong} (máximo ${maxWrong}). Repasa las lecciones y vuelve a intentarlo cuando quieras.`,onClose:()=>onDone(null)})}});
}

// ── Saltar a una sección ──
// El estado de finalización, la selección de unidades pendientes y los IDs de lección los decide Rust.
export function sectionPlan(course,unit){
  const candidates=course.units.slice(0,course.units.indexOf(unit));
  const result=sectionSkipProgressPlan({
    units:candidates.map(({nodes})=>({nodes:nodes.map(({lessons,lessonId})=>({lessons,lessonId}))})),
    pools:candidates.map(unitQs),
    progress:st.pl||{}
  });
  return {...result,skipped:result.skippedIndices.map(index=>candidates[index])};
}
// Pantalla previa («¡Supera esta prueba para saltar a la sección!») y, si acepta, la prueba. onDone(sc|null) igual que skipTest.
export function skipToSection({course,unit,onDone,onLater}){
  const p=sectionPlan(course,unit),name=`${unit.etapa?`Etapa ${unit.etapa}, `:''}Unidad ${unit.n}, Sección ${unit.section}`;
  const root=document.createElement('div');root.id='skipin';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');document.body.appendChild(root);
  const close=()=>{root.remove();document.body.classList.remove('testing');document.removeEventListener('keydown',key)},key=e=>{if(e.key==='Escape'){close();onLater?.()}};document.addEventListener('keydown',key);
  document.body.classList.add('testing');   // sin tutor IA en la prueba
  root.innerHTML=renderSkipIntro({bullHtml:bullSvg('talk',150,137),name,total:p.N,maxWrong:p.maxWrong});
  root.style.setProperty('--unit',unit.color);root.style.setProperty('--unit-d',unit.dark);
  root.querySelector('.sklater').onclick=()=>{close();onLater?.()};
  root.querySelector('.skgo').onclick=()=>{close();
    skipTest({title:'Saltar a la '+name,list:p.list,course,lessonIds:p.lessonIds,maxWrong:p.maxWrong,okText:`¡Ya puedes empezar en la ${name}!`,onDone})};
  root.querySelector('.skgo').focus();
}
