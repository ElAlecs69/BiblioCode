// Pantallas al terminar una lección: resultado → racha (si sube) → desafíos del día.
import {$} from '../../core/dom.js';
import {todaysQuests} from '../challenges/engine.js';
import {chest} from '../challenges/art.js';
import {avatar,me} from '../profile/profile.js';
import {bull,bullSvg} from '../../ui/mascot.js';
import {scoreScene,runScore} from '../score/anim.js';
import {weekDays} from '../header/pop.js';
let steps=[],i=0;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const scene=()=>`<svg class="scene" viewBox="0 0 320 200" width="320" height="200" aria-hidden="true">
<g stroke="#ffc800" stroke-width="4" stroke-linecap="round"><path d="M250 20v14M250 56v14M226 45h14M262 45h14"/></g>
<g stroke="#ce82ff" stroke-width="3" stroke-linecap="round"><path d="M78 30v8M78 52v8M66 45h8M82 45h8"/></g>
<rect x="20" y="178" width="280" height="6" rx="3" fill="#37464f"/>
<g class="mas"><svg x="42" y="96" width="82" height="75" viewBox="0 0 120 110">${bull('happy')}</svg></g>
<foreignObject x="150" y="30" width="150" height="150" class="hero">${avatar({...me(),bg:''},150)}</foreignObject></svg>`;
const label=a=>a>=100?'INCREÍBLE':a>=85?'EXCELENTE':a>=60?'MUY BIEN':'SIGUE ASÍ';
const card=(c,t,v)=>`<div class="sc" style="--c:${c}"><h4>${t}</h4><div>${v}</div></div>`;
function results(d){
  const perfect=d.acc>=100,t=d.practice?'¡Práctica completada!':perfect?'¡Lección perfecta!':'¡Lección completada!',
    s=perfect?'No tuviste ningún error en esta lección':d.acc>=80?'Casi perfecto, ¡sigue así!':'Cada práctica cuenta. ¡Vas mejorando!';
  return `${scene()}<h1>${t}</h1><p class="mu">${s}</p><div class="scs">${card('#ffc800','EXP TOTALES','⚡ '+d.gain)}${card('#89e219',label(d.acc),'🎯 '+d.acc+'%')}${card('#1cb0f6','GEMAS','💎 +'+d.gems)}</div>`;
}
const camp=()=>`<svg class="camp" viewBox="0 0 320 170" width="300" height="160" aria-hidden="true"><rect x="30" y="156" width="260" height="6" rx="3" fill="#37464f"/>
<g class="cbull"><svg x="40" y="48" width="118" height="108" viewBox="0 0 120 110">${bull('happy')}</svg></g>
<rect x="196" y="132" width="86" height="20" rx="10" fill="#8a5a36" transform="rotate(-8 239 142)"/><rect x="190" y="136" width="86" height="20" rx="10" fill="#a8703f" transform="rotate(6 233 146)"/><circle cx="276" cy="143" r="8" fill="#f2c6a0"/><circle cx="188" cy="146" r="8" fill="#f2c6a0"/>
<g class="cfl"><path d="M236 138c-26-8-24-34-6-52 2 14 12 16 16 8 10 14 28 22 18 40-6 8-18 10-28 4z" fill="#ff9a2e"/><path d="M238 138c-12-4-12-18-2-28 2 8 8 8 10 4 6 8 14 14 8 24-4 4-10 4-16 0z" fill="#ffd23f"/></g></svg>`;
const streak=d=>`<h1>¡Tu racha de ${d.streak} ${d.streak===1?'día':'días'}${d.streak===1?' empieza hoy':''}!</h1>${camp()}
<div class="wk7 wkbig">${weekDays().map(x=>`<div class="${x.on?'on':''}${x.now?' now':''}"><small>${x.d}</small><i>${x.on?'✓':''}</i></div>`).join('')}</div>
<p class="mu tipb">${d.streak===1?'Tip: ¡practica mañana para no volver a cero!':'¡Sigue así! Estudia cada día para no perderla.'}</p>`;
function quests(){
  const rows=todaysQuests().map(q=>{
    const state=q.got?'open':q.done?'ready':'wait';
    return `<div class="qr${q.done?' ok':''}"><span class="qi">${q.icon}</span><div class="qb"><div class="qt">${esc(q.text)}</div>
<div class="qbar"><i data-w="${q.v/q.n*100}" style="width:0"></i><span>${q.shown} / ${q.n}</span></div></div>${chest(q.slot,state,44)}</div>`}).join('');
  return `<h1 class="ttl">¡Así van tus desafíos del día!</h1><div class="dq">${rows}</div>`;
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
