import {st} from '../../core/store.js';
import {MONTHS,MONTH_ART} from '../../data/challenges.js';
import {todaysQuests} from './engine.js';
import {chest,medal} from './art.js';
import {renderChallenges as renderChallengesHtml} from '../../wasm/client-logic.js';
export function timeLeft(){
  const n=new Date(),end=new Date(n.getFullYear(),n.getMonth(),n.getDate()+1),ms=end-n,h=Math.ceil(ms/36e5);
  return ms<36e5?Math.max(1,Math.ceil(ms/6e4))+' MIN':h+(h===1?' HORA':' HORAS');
}
const monthInfo=()=>{
  const n=new Date(),m=n.getMonth(),last=new Date(n.getFullYear(),m+1,0).getDate(),left=last-n.getDate();
  return {m,name:MONTHS[m],left,next:MONTHS[(m+1)%12],nm:(m+1)%12,goal:st.mc?.goal||last,n:st.mc?.n||0,done:!!st.mc?.done,year:n.getFullYear()};
};
const clock='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6.5"/><path d="M8 4.5V8l2.5 1.5"/></svg>';

export function renderChallenges(root){
  const i=monthInfo(),quests=todaysQuests().map(q=>{
    const state=q.got?'open':q.done?'ready':'wait';
    const title=q.got?'Cofre abierto':q.done?'Abrir cofre: +'+q.gems+' gemas':'Se abre al completar el desafío';
    return {...q,state,title,chestHtml:chest(q.slot,state,44)};
  });
  const medals=[
    {next:true,medalHtml:medal(i.nm,'locked',48),title:i.left<=3?`¡Ya empieza el desafío de ${i.next}!`:`Próximo: desafío de ${i.next}`},
    {medalHtml:medal(i.m,i.done?'done':'wip',48),title:`Desafío de ${i.name}`,subtitle:i.done?`${i.name} de ${i.year}`:`En curso · ${i.n} / ${i.goal}`}
  ];
  Object.keys(st.medals).sort().reverse().forEach(k=>{
    const [y,mm]=k.split('-'),m=+mm-1,r=st.medals[k];
    medals.push({
      medalHtml:medal(m,r.done?'done':'miss',48),
      title:`Desafío de ${MONTHS[m]}`,
      subtitle:`${r.done?'':'Sin completar · '+r.n+' / '+r.goal+' · '}${MONTHS[m]} de ${y}`
    });
  });
  const html=renderChallengesHtml({
    month:{...i,color:MONTH_ART[i.m][0]},
    timeLeft:timeLeft(),clockHtml:clock,
    currentMedalHtml:medal(i.m,i.done?'done':'wip',44),
    quests,medals
  });
  root.innerHTML=html.main;
  const side=document.getElementById('medals-side');if(side)side.innerHTML=html.medals;
}
export const tickTime=()=>{const t=document.querySelector('#tleft span');if(t)t.textContent=timeLeft()};
