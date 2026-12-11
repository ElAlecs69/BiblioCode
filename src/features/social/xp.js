// Panel «EXP ganado»: elige Día / Mes / Año y dibuja la gráfica; si hay `vs`, compara con esa persona (como Duolingo).
import {series,periods,loadXp} from '../../services/social.js';
import {lineChart} from './chart.js';
import {esc,fmt} from './ui.js';
export const GRANS=[['day','DÍA'],['month','MES'],['year','AÑO']];
export const prefetchXp=(...ids)=>Promise.all(ids.map(loadXp));
export function xpPanel({id,name,gran,vs}){
  const a=series(id,gran),per=periods(id),sum=v=>v.reduce((x,y)=>x+y,0);
  const S=[{name,color:'#1cb0f6',vals:a.vals}];
  if(vs){S.push({name:'Tú',color:'var(--tx)',vals:series(vs,gran).vals})}
  const legend=S.map(s=>`<div class="lg"><span><i class="ld" style="background:${s.color}"></i>${esc(s.name)}</span><b${s.color==='var(--tx)'?' class="mu"':''}>${fmt(sum(s.vals))} EXP</b></div>`).join('');
  const card=(k,l,v)=>`<div class="xc${gran===k?' on':''}"><b>${fmt(v)}</b><small>${l}</small></div>`;
  return `<div class="xcs">${card('day','EXP hoy',per.day)}${card('month','EXP este mes',per.month)}${card('year','EXP este año',per.year)}</div>
<div class="seg" role="tablist" aria-label="Periodo de EXP">${GRANS.map(([k,t])=>`<button role="tab" aria-selected="${gran===k}" class="${gran===k?'sel':''}" data-gran="${k}">${t}</button>`).join('')}</div>
<div class="xbox"><small class="mu">${a.range}</small>${legend}${lineChart({labels:a.labels,series:S})}</div>`;
}
