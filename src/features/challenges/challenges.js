import {st} from '../../core/store.js';
import {MONTHS,MONTH_ART} from '../../data/challenges.js';
import {todaysQuests} from './engine.js';
import {chest,medal} from './art.js';

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function timeLeft(){
  const n=new Date(),end=new Date(n.getFullYear(),n.getMonth(),n.getDate()+1),ms=end-n,h=Math.ceil(ms/36e5);
  return ms<36e5?Math.max(1,Math.ceil(ms/6e4))+' MIN':h+(h===1?' HORA':' HORAS');
}
const monthInfo=()=>{
  const n=new Date(),m=n.getMonth(),last=new Date(n.getFullYear(),m+1,0).getDate(),left=last-n.getDate();
  return {m,name:MONTHS[m],left,next:MONTHS[(m+1)%12],nm:(m+1)%12,goal:st.mc?.goal||last,n:st.mc?.n||0,done:!!st.mc?.done,year:n.getFullYear()};
};
const clock='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 4.5V8l2.5 1.5"/></svg>';

function monthly(){
  const i=monthInfo(),pct=Math.min(100,i.n/i.goal*100),d=i.left===0?'ÚLTIMO DÍA':i.left+(i.left===1?' DÍA':' DÍAS');
  return `<section class="mon" style="--mc:${MONTH_ART[i.m][0]}" aria-label="Desafío mensual">
<span class="pill">${i.name.toUpperCase()}</span><h2>Desafío de ${i.name}</h2><div class="tl">${clock}<span>${d}</span></div>
<div class="mbox"><h3>${i.done?'¡Completaste el desafío!':`Completa ${i.goal} desafíos del día`}</h3>
<div class="mbar" role="progressbar" aria-valuemin="0" aria-valuemax="${i.goal}" aria-valuenow="${Math.min(i.n,i.goal)}"><i style="width:${pct}%"></i><span>${Math.min(i.n,i.goal)} / ${i.goal}</span><div class="mdl">${medal(i.m,i.done?'done':'wip',44)}</div></div></div></section>`;
}
function quests(){
  return todaysQuests().map(q=>{
    const state=q.got?'open':q.done?'ready':'wait',title=q.got?'Cofre abierto':q.done?'Abrir cofre: +'+q.gems+' gemas':'Se abre al completar el desafío';
    return `<div class="qr${q.done?' ok':''}"><span class="qi" aria-hidden="true">${q.icon}</span><div class="qb"><div class="qt">${esc(q.text)}</div>
<div class="qbar" role="progressbar" aria-valuemin="0" aria-valuemax="${q.n}" aria-valuenow="${q.shown}"><i style="width:${q.v/q.n*100}%"></i><span>${q.shown} / ${q.n}</span></div></div>
<button class="chest ${state}" data-claim="${q.slot}" ${state==='ready'?'':'disabled'} title="${title}" aria-label="${title}">${chest(q.slot,state,44)}${state==='ready'?`<small>+${q.gems} 💎</small>`:''}</button></div>`;
  }).join('');
}
export function medalsPanel(){
  const i=monthInfo(),rows=[];
  rows.push(`<div class="mr next">${medal(i.nm,'locked',48)}<div><b>${i.left<=3?`¡Ya empieza el desafío de ${i.next}!`:`Próximo: desafío de ${i.next}`}</b></div></div>`);
  rows.push(`<div class="mr">${medal(i.m,i.done?'done':'wip',48)}<div><b>Desafío de ${i.name}</b><small>${i.done?`${i.name} de ${i.year}`:`En curso · ${i.n} / ${i.goal}`}</small></div></div>`);
  Object.keys(st.medals).sort().reverse().forEach(k=>{
    const [y,mm]=k.split('-'),m=+mm-1,r=st.medals[k];
    rows.push(`<div class="mr">${medal(m,r.done?'done':'miss',48)}<div><b>Desafío de ${MONTHS[m]}</b><small>${r.done?'':'Sin completar · '+r.n+' / '+r.goal+' · '}${MONTHS[m]} de ${y}</small></div></div>`);
  });
  return `<h3>Medallas mensuales</h3>${rows.join('')}`;
}
export function renderChallenges(root){
  root.innerHTML=monthly()+`<div class="dh"><h2>Desafíos del día</h2><span class="tleft" id="tleft">${clock}<span>${timeLeft()}</span></span></div>
<div class="dq">${quests()}</div><div class="panel medals inmain">${medalsPanel()}</div>`;
  const side=document.getElementById('medals-side');if(side)side.innerHTML=medalsPanel();
}
export const tickTime=()=>{const t=document.querySelector('#tleft span');if(t)t.textContent=timeLeft()};
