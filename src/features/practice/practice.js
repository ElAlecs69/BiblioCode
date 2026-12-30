// Pantalla Practicar. Se alimenta del modelo del estudiante (services/mastery.js): dominio por tema, curva de olvido, fluidez y tendencia.
// Tres formas de practicar: ejercicios adaptativos (puntos débiles + repasos que tocan + exploración), teoría con tarjetas y duelo 1vs1.
import {st,save,MAX_HP,infinite,dkey} from '../../core/store.js';
import {lessons} from '../../data/exercises.js';
import {course} from '../../data/course.js';
import {buildSubjectPracticeSet,buildLessonsPracticeSet,getCourseSubjectReport,buildPracticePlan} from '../../services/learning-analytics.js';
import {buildTopics,weakTopics,summarize,composeSession} from '../../services/mastery.js';
import {countTheory} from '../../services/theory.js';
import {coachFacts,coachPlan,localPlan,WHY_TEXT,WHY_ICON} from '../../services/study-coach.js';
import {isGuest} from '../auth/session.js';
import {isDuelCourse} from '../../duel/problems.js';
import {renderTheory} from './theory.js';
import {renderDuel,stopDuel} from '../duel/duel.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=x=>Math.round(Math.max(0,Math.min(1,x))*100);
const card=t=>`<button class="pr-card" data-review-lessons="${esc(t.lessonIds.join(','))}"><span class="pr-txt"><b>${esc(t.title)}</b><small>${esc(WHY_TEXT[t.weakness])} · dominas ~${pct(t.strength)} %</small></span><span class="pr-art" aria-hidden="true">${WHY_ICON[t.weakness]}</span></button>`;

let mode='home',coachBusy=false;
export const leavePractice=()=>{stopDuel();mode='home'};

export function renderPractice(root,onStart){
  if(mode==='duel')return renderDuel(root,{onBack:()=>{mode='home';renderPractice(root,onStart)}});
  if(mode==='theory')return renderTheory(root,{course,bank:lessons,onBack:()=>{mode='home';renderPractice(root,onStart)}});

  const events=st.learning?.events||[],topics=buildTopics(course,lessons,events),weak=weakTopics(topics,5),sum=summarize(course,lessons,events);
  const theory=countTheory(course,lessons),report=getCourseSubjectReport(course),plan=buildPracticePlan(course,lessons,1);
  const inf=infinite(),low=!inf&&st.hp<MAX_HP,has=weak.length>0,active=topics.length>0||(report.activeSubjects>0&&plan.length>0);
  const title=has?'Refuerza tus puntos débiles':active?'¡Vas muy bien!':'Aún no hay nada que reforzar';
  const sub=has?`Hoy toca: ${weak[0].title}${low?' · y recupera vidas':''}`:active?'No detectamos puntos débiles. Haz un repaso rápido.':'Completa una lección en Aprender y vuelve aquí';
  const duelOk=!isGuest()&&isDuelCourse(course.id);
  // Con vidas incompletas siempre hay una práctica disponible, aunque todavía no haya nada que reforzar.
  const hearts=()=>{
    const all=course.units.flatMap(u=>u.nodes.flatMap(n=>n.lessons||[n.lessonId])).filter(id=>lessons[id]?.length);
    const done=all.filter(id=>st.pl?.[id]),ids=done.length?done:all.slice(0,3);
    return ids.flatMap(id=>lessons[id].map((e,i)=>({...e,_lessonId:id,_exerciseIndex:i}))).filter(e=>e.t!=='code').sort(()=>Math.random()-.5).slice(0,6);
  };
  const facts=coachFacts(topics,sum,theory),cached=st.coach?.day===dkey()?st.coach:null;
  const planText=cached?.text||null;

  const meter=sum.retainedNow==null?'':`<div class="pr-meter" aria-label="Retención estimada"><div><span>Hoy</span><div class="pr-bar"><i style="width:${pct(sum.retainedNow)}%"></i></div><b>${pct(sum.retainedNow)} %</b></div>
    <div><span>En 7 días sin repasar</span><div class="pr-bar low"><i style="width:${pct(sum.retainedIn7)}%"></i></div><b>${pct(sum.retainedIn7)} %</b></div></div>`;
  root.innerHTML=`<h1 class="ph">Practicar</h1>
  <h2 class="pr-h">Repaso de hoy</h2>
  <section class="pr-hero"><div class="pr-copy"><h3>${esc(title)}</h3><p>${esc(sub)}</p></div>
    ${has?'<button class="pr-go" data-review-top>EMPEZAR</button>':active?'<button class="pr-go" data-review-quick>REPASO RÁPIDO</button>':''}${low?'<button class="pr-go" data-hearts>PRACTICAR +1 ❤️</button>':''}<span class="pr-mascot" aria-hidden="true">🐂</span></section>
  <div class="pr-modes">
    <button class="pr-mode" data-mode="theory"${theory.total?'':' disabled'}><span aria-hidden="true">📚</span><b>Teoría</b><small>${theory.due?`${theory.due} por repasar`:theory.fresh?`${Math.min(theory.fresh,4)} nuevas`:'Completa lecciones primero'}</small></button>
    <button class="pr-mode" data-mode="duel"${duelOk?'':' disabled'}><span aria-hidden="true">⚔️</span><b>Duelo 1vs1</b><small>${isGuest()?'Necesitas una cuenta':duelOk?'Mismo problema, gana el más rápido':'Aún no disponible en este programa'}</small></button>
  </div>
  ${active?`<h2 class="pr-h">Tu plan de hoy</h2><section class="pr-plan"><p class="pr-plan-t" id="pr-plan-t">${esc(planText||localPlan(facts))}</p>${meter}
    <button class="pr-ai" data-coach${coachBusy?' disabled':''}>${cached?.source==='ai'?'🤖 Plan de la IA · volver a pedir':'🤖 Mejorar mi plan con IA'}</button>
    <small class="pr-priv">A la IA solo se envían cifras agregadas por tema (porcentajes y conteos), nunca tus respuestas ni datos personales.</small></section>`:''}
  ${has?`<h2 class="pr-h">Tus puntos débiles</h2><div class="pr-list">${weak.map(card).join('')}</div>`:''}`;

  const run=set=>{if(set.length)onStart(set[0]._lessonId,{practice:true,exerciseSet:set})};
  const adaptive=()=>{
    let set=composeSession(course,lessons,events,{size:10,completed:st.pl||{}});
    if(!set.length&&plan[0])set=buildSubjectPracticeSet(course,lessons,plan[0].subjectId,10);
    run(set);
  };
  root.onclick=async e=>{
    if(e.target.closest('[data-hearts]'))return run(hearts());
    const topic=e.target.closest('[data-review-lessons]');
    if(topic)return run(buildLessonsPracticeSet(course,lessons,topic.dataset.reviewLessons.split(',').filter(Boolean),10));
    if(e.target.closest('[data-review-top],[data-review-quick]'))return adaptive();
    const m=e.target.closest('[data-mode]');
    if(m&&!m.disabled){mode=m.dataset.mode;return renderPractice(root,onStart)}
    if(e.target.closest('[data-coach]')&&!coachBusy){
      coachBusy=true;const btn=e.target.closest('[data-coach]');btn.disabled=true;btn.textContent='🤖 Pensando…';
      const out=await coachPlan(facts,{useAi:true});coachBusy=false;
      st.coach={day:dkey(),text:out.text,source:out.source};save();
      if(root.isConnected){renderPractice(root,onStart);if(out.source==='local')root.querySelector('.pr-priv')?.insertAdjacentHTML('afterend','<small class="pr-priv">La IA no está disponible ahora; este es el plan automático.</small>')}
    }
  };
}
