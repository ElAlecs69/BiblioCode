import {st,addGems,today} from '../../core/store.js';
import {POOL,CHEST_GEMS,MONTH_GEMS} from '../../data/challenges.js';

// RNG determinista por fecha: los 3 desafíos son los mismos todo el día y cambian al siguiente.
const rng=seed=>{let a=[...seed].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}};
const D=()=>(st.dq.done||(st.dq.done={}),st.dq.got||(st.dq.got={}),st.dq);

export function todaysQuests(){
  const r=rng(st.dt||today),used=new Set();
  return [0,1,2].map(slot=>{
    const ids=Object.keys(POOL).filter(k=>POOL[k].t[slot]&&!used.has(k)),id=ids[Math.floor(r()*ids.length)];used.add(id);
    const p=POOL[id],n=p.t[slot],v=p.val(st);
    return {slot,id,icon:p.icon,text:p.text(n),n,v:Math.min(v,n),shown:Math.min(Math.floor(v),n),done:!!D().done[slot]||v>=n,got:!!D().got[slot],gems:CHEST_GEMS[slot]};
  });
}
export const claimable=()=>todaysQuests().filter(q=>q.done&&!q.got).length;

// Marca desafíos completados, suma al desafío mensual y reparte la medalla. Se llama tras cada evento de progreso.
export function syncQuests(){
  const d=D(),qs=todaysQuests();let news=0;
  qs.forEach(q=>{if(q.done&&!d.done[q.slot]){d.done[q.slot]=1;news++;st.c.dq=(st.c.dq||0)+1;if(st.mc)st.mc.n++}});
  if(qs.every(q=>q.done)&&!d.all){d.all=1;st.c.dqd=(st.c.dqd||0)+1}
  let medal=false;
  if(st.mc&&!st.mc.done&&st.mc.n>=st.mc.goal){st.mc.done=1;st.c.mon=(st.c.mon||0)+1;addGems(MONTH_GEMS);medal=true}
  if(news)document.dispatchEvent(new CustomEvent('quest:done',{detail:{count:news}}));
  if(medal)document.dispatchEvent(new CustomEvent('month:done'));
  return news>0||medal;
}

export function claim(slot){
  const q=todaysQuests()[slot],d=D();
  if(!q||!q.done||d.got[slot])return 0;
  d.got[slot]=1;st.c.chest=(st.c.chest||0)+1;addGems(q.gems);return q.gems;
}
