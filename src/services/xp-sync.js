// Cola de EXP hacia el servidor. Rust administra el estado, los lotes y sus secuencias;
// este módulo conserva únicamente el almacenamiento local y el transporte HTTP del navegador.
import {api,ApiError} from './api.js';
import {getSession,isGuest} from '../features/auth/session.js';
import {queueXpState,prepareXpBatch,settleXpBatch} from '../wasm/client-logic.js';

const MAX=600;
const key=()=>'bc_xpq_'+getSession()?.id;
const load=()=>{try{return JSON.parse(localStorage.getItem(key()))||{}}catch{return {}}};
const save=q=>{try{localStorage.setItem(key(),JSON.stringify(q))}catch{}};
const deviceId=()=>{let d=localStorage.getItem('bc_device');if(!d){d=(crypto.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g,'');localStorage.setItem('bc_device',d)}return d};

let timer=0,flushing=false;

export function queueXp(n){
  if(isGuest()||!(n>0))return;
  save(queueXpState({queue:load(),amount:n}));
  clearTimeout(timer);
  timer=setTimeout(flushXp,2500);
}

export async function flushXp(){
  if(flushing||isGuest())return;
  flushing=true;
  try{
    for(let guard=0;guard<20;guard++){
      const prepared=prepareXpBatch({queue:load(),max:MAX});
      save(prepared.queue);
      const batch=prepared.batch;
      if(!batch)break;
      try{
        const result=await api.post('/api/xp',{
          device:deviceId(),
          seq:batch.seq,
          xp:batch.xp
        },{keepalive:true});
        save(settleXpBatch({queue:load(),seq:batch.seq}));
        window.dispatchEvent(new CustomEvent('bc:xp-synced',{detail:result}));
      }catch(error){
        if(error instanceof ApiError&&error.status>=400&&error.status<500&&error.status!==429&&error.status!==401){
          save(settleXpBatch({queue:load(),seq:batch.seq}));
          continue;
        }
        break;
      }
    }
  }finally{
    flushing=false;
  }
}

export function startXpSync(){
  window.addEventListener('online',flushXp);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushXp()});
  setInterval(flushXp,60000);
  flushXp();
}
