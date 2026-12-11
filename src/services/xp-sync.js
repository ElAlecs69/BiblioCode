// Cola de EXP hacia el servidor. El EXP se gana en el cliente (addXp) y se envía por lotes con número de secuencia:
// si un lote se reenvía (red inestable, doble pestaña) el servidor lo reconoce y no lo cuenta dos veces.
// Un lote «en vuelo» queda congelado hasta que el servidor lo confirme, así el reintento es idéntico.
import {api,ApiError} from './api.js';
import {getSession,isGuest} from '../features/auth/session.js';
const MAX=600;                                                   // tope por lote (el servidor rechaza más)
const key=()=>'bc_xpq_'+getSession()?.id;
const load=()=>{try{return JSON.parse(localStorage.getItem(key()))||{}}catch{return {}}};
const save=q=>{try{localStorage.setItem(key(),JSON.stringify(q))}catch{}};
const deviceId=()=>{let d=localStorage.getItem('bc_device');if(!d){d=(crypto.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g,'');localStorage.setItem('bc_device',d)}return d};
let timer=0,flushing=false;
export function queueXp(n){
  if(isGuest()||!(n>0))return;
  const q=load();q.pending=(q.pending||0)+Math.floor(n);save(q);
  clearTimeout(timer);timer=setTimeout(flushXp,2500);
}
export async function flushXp(){
  if(flushing||isGuest())return;flushing=true;
  try{
    for(let guard=0;guard<20;guard++){
      const q=load();
      if(!q.inflight){
        if(!q.pending)break;
        const xp=Math.min(MAX,q.pending);q.pending-=xp;q.seq=(q.seq||0)+1;q.inflight={seq:q.seq,xp};save(q);
      }
      const b=load().inflight;
      try{
        const r=await api.post('/api/xp',{device:deviceId(),seq:b.seq,xp:b.xp},{keepalive:true});
        const q2=load();q2.inflight=null;save(q2);
        window.dispatchEvent(new CustomEvent('bc:xp-synced',{detail:r}));
      }catch(e){
        if(e instanceof ApiError&&e.status>=400&&e.status<500&&e.status!==429&&e.status!==401){const q2=load();q2.inflight=null;save(q2);continue}   // lote inválido: se descarta
        break;                                                  // sin red / servidor ocupado: se reintenta más tarde con el MISMO lote
      }
    }
  }finally{flushing=false}
}
export function startXpSync(){
  window.addEventListener('online',flushXp);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushXp()});
  setInterval(flushXp,60000);flushXp();
}
