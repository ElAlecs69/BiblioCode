// Elige la siguiente pregunta según el nivel; la IA del servidor crea una nueva si está disponible.
import {ai} from '../../services/ai.js';
import {runCode} from '../../services/runner.js';
import {lessons} from '../../data/exercises.js';
import {nextLevel} from '../../world/tiles.js';
// Nivel global: vale para todas las unidades y se conserva al recargar.
const KEY='bc-level';
const load=()=>{try{return Number(localStorage.getItem(KEY))||2}catch{return 2}};
let level=load();
const rank=e=>e.challengeId?3:e.t==='mc'?1:2;
// Pone en la ranura la pregunta de su misma lección que mejor se ajuste al nivel.
function fit(S,slot){
  const nx=S.ex[slot],key=nx._lessonId||S.id,used=new Set(S.ex.map(e=>e.q));
  const pool=(lessons[key]||[]).map((e,x)=>({...e,_lessonId:key,_exerciseIndex:x,_exerciseId:`${key}:${x}`}))
    .filter(e=>(e.t==='code')===(nx.t==='code')&&!used.has(e.q));
  if(!pool.length)return;
  const gap=e=>Math.abs(rank(e)-level),best=Math.min(...pool.map(gap));
  if(best>gap(nx))return;
  const from=pool.filter(e=>gap(e)===best);
  S.ex[slot]=from[Math.random()*from.length|0];
}
// Al abrir una lección, desde la primera pregunta.
export function tune(S){S.ex.forEach((_,i)=>fit(S,i))}
export function adapt(S,i,good,ms,lives){
  const cur=S.ex[i],slot=i+1,nx=S.ex[slot];
  level=nextLevel(level,good,!S.tries,ms,cur.t==='code'?180000:15000,lives);
  try{localStorage.setItem(KEY,level)}catch{}
  if(!nx||(!good&&nx.t!=='code'))return;
  fit(S,slot);
  if(S.ex[slot].t==='code'){if(S.ex[slot].cases)newCode(S,slot,S.ex[slot]);return}
  const base=S.ex[slot];
  ai('question',{q:base.q,level}).then(r=>{
    const o=r?.options;
    if(!r?.available||S.i>=slot||S.ex[slot]!==base||!r.q||!Array.isArray(o)||new Set(o).size!==4||!o[r.answer])return;
    S.ex[slot]={t:'mc',q:r.q,o,a:r.answer,why:r.why,_lessonId:key,_exerciseIndex:base._exerciseIndex,_exerciseId:`${key}:ai-${Date.now()}`};
  }).catch(()=>{});
}

// Ejercicio de código nuevo. La salida esperada se obtiene ejecutando la solución de la IA, no creyendo su texto.
async function newCode(S,slot,base){
  const r=await ai('code',{topic:base.q,level});
  if(!r?.available||!r.q||!r.solution||!Array.isArray(r.inputs)||r.inputs.length!==3)return;
  const cases=[];
  for(const raw of r.inputs){
    const input=String(raw).trim()+'\n',res=await runCode('javascript',r.solution,input);
    if(res.err||!res.out.trim())return;
    cases.push([input,res.out.trim()]);
  }
  if(S.i>=slot||S.ex[slot]!==base)return;
  S.ex[slot]={...base,id:`ai-${Date.now()}`,q:`${r.q} Datos: ${cases[0][0].trim().split('\n').join(', ')}.`,cases,_exerciseId:`${base._lessonId}:ai-${Date.now()}`};
}
