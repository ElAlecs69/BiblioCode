// Pantallas al terminar una lección: resultado → racha (si sube) → desafíos del día.
import {$} from '../../core/dom.js';
import {todaysQuests} from '../challenges/engine.js';
import {chest} from '../challenges/art.js';
import {avatar,me} from '../profile/profile.js';
import {bull} from '../../ui/mascot.js';
import {scoreScene,runScore} from '../score/anim.js';
import {weekDays} from '../header/pop.js';
import {lessonSummaryCopy,lessonSummarySteps,renderLessonSummary} from '../../wasm/client-logic.js';
let steps=[],i=0;
function results(d){
  const copy=lessonSummaryCopy({accuracy:d.acc,practice:d.practice});
  return renderLessonSummary({
    kind:'result',mascotHtml:bull('happy'),avatarHtml:avatar({...me(),bg:''},150),
    title:copy.title,message:copy.message,metrics:[
      {color:'#ffc800',label:'EXP TOTALES',value:'⚡ '+d.gain},
      {color:'#89e219',label:copy.accuracyLabel,value:'🎯 '+d.acc+'%'},
      {color:'#1cb0f6',label:'GEMAS',value:'💎 +'+d.gems}
    ]
  });
}
const streak=d=>renderLessonSummary({
  kind:'streak',streak:d.streak,mascotHtml:bull('happy'),
  days:weekDays().map(x=>({label:x.d,on:x.on,now:x.now}))
});
function quests(){
  return renderLessonSummary({
    kind:'quests',
    quests:todaysQuests().map(q=>({
      icon:q.icon,text:q.text,done:q.done,percent:q.v/q.n*100,
      shown:q.shown,total:q.n,
      chestHtml:chest(q.slot,q.got?'open':q.done?'ready':'wait',44)
    }))
  });
}
function paint(){
  $('dn').innerHTML=steps[i]();runScore($('dn'));
  $('again').textContent='Continuar';
  requestAnimationFrame(()=>setTimeout(()=>$('dn').querySelectorAll('[data-w]').forEach(b=>b.style.width=b.dataset.w+'%'),60));
}
export function startSummary(d){
  const renderers={
    result:()=>results(d),
    score:()=>scoreScene(d.sc),
    streak:()=>streak(d),
    quests
  };
  steps=lessonSummarySteps({
    score:d.sc,streak:d.streak,streak0:d.streak0,quests:d.quests
  }).map(kind=>renderers[kind]);
  i=0;paint();
}
// true cuando ya no quedan pantallas
export function advance(){if(i>=steps.length-1)return true;i++;paint();return false}
