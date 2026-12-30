// Estado persistente. `c` = contadores de por vida, `dc` = contadores del día (se reinician cada día).
import {storeKey} from '../features/auth/session.js';
import {queueXp} from '../services/xp-sync.js';
const KEY=storeKey();   // clave por cuenta (cq2_<id>); invitado: cq2
export let today=new Date().toDateString();
export const MAX_HP=5;
export const monthKey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
const daysIn=d=>new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
const weekId=()=>new Date().getFullYear()+'-'+Math.floor((Date.now()-new Date(new Date().getFullYear(),0,1))/6048e5);
export const st={wk:0,wid:'',hp:5,xp:0,s:0,bs:0,g:0,ls:0,ai:0,xt:0,pf:0,dt:'',last:'',cmb:0,la:0,
  c:{},dc:{},dq:{done:{},got:{}},ach:{},wr:{},seen:{},medals:{},mc:null,aseen:0,cw:'',cm:'',me:null,since:0,fol:null,own:{},prot:0,mult:0,bp:null,pref:null,pl:{},eggs:{},cr:'preescolar',
  xh:{},sc:{},learning:{version:4,events:[],lessonStats:{},programs:{},updatedAt:null},fr:[],bl:[],rp:[],cl:null,myclan:null};   // social: xh=EXP por día, sc=score por curso, fr=amigos, bl=bloqueados, rp=reportes, cl=clan actual, myclan=clan creado por mí
try{Object.assign(st,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{}
if(!st.since)st.since=Date.now();
// Clave de día local (YYYY-MM-DD) para el historial de EXP.
export const dkey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch{}try{window.dispatchEvent(new Event('bc:saved'))}catch{}};
// Única vía para ganar EXP: actualiza total, semana, hoy y el historial diario (perfil: EXP por día/mes/año).
export function addXp(n){st.xp+=n;st.wk+=n;st.xt+=n;const k=dkey();st.xh[k]=(st.xh[k]||0)+n;queueXp(n)}
export const addGems=n=>{st.g+=n;st.c.gem=(st.c.gem||0)+n};

// Reinicios diario / semanal / mensual. Devuelve true si algo cambió (se llama al abrir y cada minuto).
export function rollover(){
  const now=new Date(),t=now.toDateString();let changed=false;
  st.bs=Math.max(st.bs||0,st.s||0);
  if(st.dt!==t){
    if(st.last){const gap=Math.round((Date.parse(t)-Date.parse(st.last))/864e5);if(gap>1){const need=gap-1;if((st.prot||0)>=need)st.prot-=need;else st.s=0}} // racha rota
    today=t;Object.assign(st,{dt:t,xt:0,ls:0,ai:0,pf:0,hp:MAX_HP,dc:{},dq:{done:{},got:{}}});changed=true;
  }
  const w=weekId();if(st.wid!==w){st.wid=w;changed=true}   // wk (EXP del ciclo de liga) lo reinicia leagues/cycle.js
  const m=monthKey(now);
  if(!st.mc||st.mc.m!==m){
    if(st.mc)st.medals[st.mc.m]={n:st.mc.n,goal:st.mc.goal,done:st.mc.done?1:0};
    st.mc={m,n:0,goal:daysIn(now),done:0};changed=true;
  }
  if(changed)save();
  return changed;
}
rollover();
// Migración: lo ganado hoy antes de existir el historial se anota en el día de hoy; se descarta lo de hace más de ~3 años.
{const k=dkey();if(st.xt&&!st.xh[k])st.xh[k]=st.xt;const lim=dkey(new Date(Date.now()-1100*864e5));Object.keys(st.xh).forEach(d=>{if(d<lim)delete st.xh[d]})}
// Pase de batalla de la temporada (mes actual). Se reinicia solo al cambiar de mes.
export const pass=()=>{const m=monthKey();if(!st.bp||st.bp.m!==m)st.bp={m,base:st.xp,prem:0,got:{}};return st.bp};
export const infinite=()=>!!pass().prem;   // el pase Élite da vidas ilimitadas
