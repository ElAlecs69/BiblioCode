// Pantalla Practicar. Se alimenta del modelo del estudiante (services/mastery.js): dominio por tema, curva de olvido, fluidez y tendencia.
// Tres formas de practicar: ejercicios adaptativos (puntos débiles + repasos que tocan + exploración), teoría con tarjetas y duelo 1vs1.
import {st,save,MAX_HP,infinite,dkey} from '../../core/store.js';
import {lessons} from '../../data/exercises.js';
import {course} from '../../data/course.js';
import {buildSubjectPracticeSet,buildLessonsPracticeSet,getCourseSubjectReport,buildPracticePlan} from '../../services/learning-analytics.js';
import {buildTopics,weakTopics,summarize,composeSession} from '../../services/mastery.js';
import {countTheory} from '../../services/theory.js';
import {coachFacts,coachPlan,localPlan} from '../../services/study-coach.js';
import {isGuest} from '../auth/session.js';
import {isDuelCourse,practiceHeartSet,practiceHomeModel,renderPracticeHome} from '../../wasm/client-logic.js';
import {renderTheory} from './theory.js';
import {renderDuel,stopDuel} from '../duel/duel.js';

let mode='home',coachBusy=false;
export const leavePractice=()=>{stopDuel();mode='home'};

export function renderPractice(root,onStart){
  if(mode==='duel')return renderDuel(root,{onBack:()=>{mode='home';renderPractice(root,onStart)}});
  if(mode==='theory')return renderTheory(root,{course,bank:lessons,onBack:()=>{mode='home';renderPractice(root,onStart)}});

  const events=st.learning?.events||[],topics=buildTopics(course,lessons,events),weak=weakTopics(topics,5),sum=summarize(course,lessons,events);
  const theory=countTheory(course,lessons),report=getCourseSubjectReport(course),plan=buildPracticePlan(course,lessons,1);
  const inf=infinite(),low=!inf&&st.hp<MAX_HP;
  const guest=isGuest(),duelOk=!guest&&isDuelCourse(course.id);
  // Con vidas incompletas siempre hay una práctica disponible, aunque todavía no haya nada que reforzar.
  const hearts=()=>{
    const lessonIds=course.units.flatMap(u=>u.nodes.flatMap(n=>n.lessons||[n.lessonId]));
    return practiceHeartSet({
      lessonIds,pools:lessonIds.map(id=>lessons[id]||[]),
      completed:st.pl||{},limit:6
    });
  };
  const facts=coachFacts(topics,sum,theory),cached=st.coach?.day===dkey()?st.coach:null;
  const viewModel=practiceHomeModel({
    topics,weak,summary:sum,theory,report,planCount:plan.length,
    lowHealth:low,guest,duelEnabled:duelOk,coachBusy,
    cachedPlanText:cached?.text,cachedAiPlan:cached?.source==='ai',
    localPlanText:localPlan(facts)
  });
  root.innerHTML=renderPracticeHome(viewModel);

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
