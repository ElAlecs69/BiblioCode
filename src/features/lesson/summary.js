// Pantallas al terminar una lección: resultado → racha (si sube) → desafíos del día.
import {$} from '../../core/dom.js';
import {todaysQuests} from '../challenges/engine.js';
import {chest} from '../challenges/art.js';
import {avatar,me} from '../profile/profile.js';
import {bull} from '../../ui/mascot.js';
import {scoreScene,runScore} from '../score/anim.js';
import {weekDays} from '../header/pop.js';
import {renderLessonSummary} from '../../wasm/client-logic.js';
let steps=[],i=0;
const label=a=>a>=100?'INCREÍBLE':a>=85?'EXCELENTE':a>=60?'MUY BIEN':'SIGUE ASÍ';
function results(d){
  const perfect=d.acc>=100,t=d.practice?'¡Práctica completada!':perfect?'¡Lección perfecta!':'¡Lección completada!',
    s=perfect?'No tuviste ningún error en esta lección':d.acc>=80?'Casi perfecto, ¡sigue así!':'Cada práctica cuenta. ¡Vas mejorando!';
  return renderLessonSummary({
    kind:'result',mascotHtml:bull('happy'),avatarHtml:avatar({...me(),bg:''},150),
    title:t,message:s,metrics:[
      {color:'#ffc800',label:'EXP TOTALES',value:'⚡ '+d.gain},
      {color:'#89e219',label:label(d.acc),value:'🎯 '+d.acc+'%'},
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
  steps=[()=>results(d)];if(d.sc&&d.sc.to>d.sc.from)steps.push(()=>scoreScene(d.sc));if(d.streak>d.streak0)steps.push(()=>streak(d));if(d.quests)steps.push(quests);i=0;paint();
}
// true cuando ya no quedan pantallas
export function advance(){if(i>=steps.length-1)return true;i++;paint();return false}
