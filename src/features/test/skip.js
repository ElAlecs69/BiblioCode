// Saltar a una sección aprobando una prueba. Solo se ofrece en la primera lección de cada sección bloqueada (botón «¿SALTAR AQUÍ?»).
// Al aprobar, todo lo anterior queda completado y da el score de siempre (LESSON_SCORE c/u), pero NO da EXP ni gemas.
// Durante la prueba no hay tutor IA ni se gastan vidas.
import {lessons} from '../../data/exercises.js';
import {st,save} from '../../core/store.js';
import {addScore,scoreOf,LESSON_SCORE} from '../score/score.js';
import {runQuiz} from './quiz.js';
import {bullSvg} from '../../ui/mascot.js';
export const ids=n=>n.lessons||[n.lessonId];
export const nodeQs=n=>ids(n).flatMap(i=>lessons[i]||[]);
export const unitQs=u=>u.nodes.filter(n=>n.kind!=='intro'&&n.kind!=='boss').flatMap(nodeQs);
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
export const pick=(qs,k)=>{const seen=new Set();return shuffle(qs).filter(e=>!seen.has(e.q)&&seen.add(e.q)).slice(0,k)};
// Marca lecciones como hechas y suma su score. Devuelve los datos para la animación de score.
export function markDone(lessonIds,course){
  const b=scoreOf(course.id);let n=0;lessonIds.forEach(i=>{if(!st.pl[i]){st.pl[i]=1;n++}});
  const r=n?addScore(course.id,n*LESSON_SCORE):{before:1,after:1};save();
  return {name:course.name,badge:course.badge,from:b,to:scoreOf(course.id),up:r.after>r.before};
}
// N preguntas al azar; se aprueba con a lo sumo `maxWrong` errores. onDone(sc|null): sc = datos de score si aprobó.
export function skipTest({title,qs,list:given,course,lessonIds,N=4,maxWrong=1,okText,onDone}){
  const list=given||pick(qs,N),wrongs=l=>l.filter(x=>!x.ok).length;
  if(!list.length)return onDone(markDone(lessonIds,course));
  runQuiz({title,total:list.length,next:log=>log.length<list.length&&wrongs(log)<=maxWrong?{e:list[log.length]}:null,
    onEnd:(log,finish)=>{const ok=log.length===list.length&&wrongs(log)<=maxWrong;
      if(ok){const sc=markDone(lessonIds,course);finish({mood:'happy',title:'¡Prueba superada!',text:okText||`Respondiste bien ${log.length-wrongs(log)} de ${list.length}. ¡Contenido saltado!`,onClose:()=>onDone(sc)})}
      else finish({mood:'worried',title:'Todavía no',text:`Fallaste ${wrongs(log)} (máximo ${maxWrong}). Repasa las lecciones y vuelve a intentarlo cuando quieras.`,onClose:()=>onDone(null)})}});
}

// ── Saltar a una sección ──
const doneN=n=>ids(n).every(i=>st.pl[i]);
// Plan de la prueba: preguntas repartidas entre las secciones que se saltan (las más cercanas primero), máx. 10; se permite 1 error cada 5.
export function sectionPlan(course,unit){
  const skipped=course.units.slice(0,course.units.indexOf(unit)).filter(u=>!u.nodes.every(doneN));
  const pools=skipped.map(u=>shuffle(unitQs(u))).filter(p=>p.length).reverse();
  const N=Math.max(4,Math.min(10,pools.length*3)),seen=new Set(),list=[];
  for(let r=0;list.length<N&&pools.some(p=>p.length);r++)pools.forEach(p=>{while(p.length&&list.length<N){const e=p.shift();if(!seen.has(e.q)){seen.add(e.q);list.push(e);break}}});
  return {skipped,list,N:list.length,maxWrong:Math.max(1,Math.floor(list.length/5)),lessonIds:skipped.flatMap(u=>u.nodes.flatMap(ids))};
}
// Pantalla previa («¡Supera esta prueba para saltar a la sección!») y, si acepta, la prueba. onDone(sc|null) igual que skipTest.
export function skipToSection({course,unit,onDone,onLater}){
  const p=sectionPlan(course,unit),name=`${unit.etapa?`Etapa ${unit.etapa}, `:''}Unidad ${unit.n}, Sección ${unit.section}`;
  const root=document.createElement('div');root.id='skipin';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');document.body.appendChild(root);
  const close=()=>{root.remove();document.body.classList.remove('testing');document.removeEventListener('keydown',key)},key=e=>{if(e.key==='Escape'){close();onLater?.()}};document.addEventListener('keydown',key);
  document.body.classList.add('testing');   // sin tutor IA en la prueba
  root.innerHTML=`<div class="skm"><div class="skb">${bullSvg('talk',150,137)}<svg class="skd" width="170" height="70" viewBox="0 0 170 70" aria-hidden="true"><ellipse cx="85" cy="42" rx="80" ry="24" style="fill:var(--unit-d)"/><ellipse cx="85" cy="34" rx="80" ry="24" style="fill:var(--unit)"/><path d="M68 34l12 9 22-16" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <h1></h1><p class="mu"></p></div><div class="skf"><button class="sklater">QUIZÁ MÁS TARDE</button><button class="skgo">EMPECEMOS</button></div>`;
  root.style.setProperty('--unit',unit.color);root.style.setProperty('--unit-d',unit.dark);
  root.querySelector('h1').textContent=`¡Supera esta prueba para saltar a la ${name}!`;
  root.querySelector('p').textContent=!p.N?'Esta vez no hay preguntas que hacer: puedes saltar directo.':`${p.N} preguntas sobre lo que te saltarás · máximo ${p.maxWrong} ${p.maxWrong===1?'error':'errores'} · sin tutor IA ni vidas.`;
  root.querySelector('.sklater').onclick=()=>{close();onLater?.()};
  root.querySelector('.skgo').onclick=()=>{close();
    skipTest({title:'Saltar a la '+name,list:p.list,course,lessonIds:p.lessonIds,maxWrong:p.maxWrong,okText:`¡Ya puedes empezar en la ${name}!`,onDone})};
  root.querySelector('.skgo').focus();
}
