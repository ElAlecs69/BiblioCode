// Estado persistente. `c` = contadores de por vida, `dc` = contadores del día (se reinician cada día).
import {storeKey} from '../features/auth/session.js';
import {queueXp} from '../services/xp-sync.js';
import {ensureBattlePass,gainGems as gainGemsWasm,gainXp as gainXpWasm,initializeLocalState,migrateXpHistory as migrateXpHistoryWasm,rolloverState as rolloverStateWasm} from '../wasm/client-logic.js';
const KEY=storeKey();   // clave por cuenta (cq2_<id>); invitado: cq2
export let today=new Date().toDateString();
export const MAX_HP=5;
export const monthKey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
const daysIn=d=>new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
const weekId=()=>new Date().getFullYear()+'-'+Math.floor((Date.now()-new Date(new Date().getFullYear(),0,1))/6048e5);
let serialized=null;
if(typeof localStorage!=='undefined'){
  try{serialized=localStorage.getItem(KEY)}
  catch(error){console.warn('No se pudo leer el estado local guardado.',error)}
}
export const st=initializeLocalState(serialized,Date.now());
// Clave de día local (YYYY-MM-DD) para el historial de EXP.
export const dkey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch{}try{window.dispatchEvent(new Event('bc:saved'))}catch{}};
// Única vía para ganar EXP; el WASM actualiza el estado y la cola conserva la sincronización de red.
export function addXp(n){
  const updated=gainXpWasm({state:{xp:st.xp,wk:st.wk,xt:st.xt,xh:st.xh},amount:n,day:dkey()});
  st.xp=updated.xp;st.wk=updated.wk;st.xt=updated.xt;Object.assign(st.xh,updated.xh);queueXp(n);
}
export const addGems=n=>{
  const updated=gainGemsWasm({state:{g:st.g,c:st.c},amount:n});
  st.g=updated.g;st.c.gem=updated.gem;
};

// Reinicios diario / semanal / mensual. Devuelve true si algo cambió (se llama al abrir y cada minuto).
export function rollover(){
  const now=new Date(),t=now.toDateString(),gapDays=st.last?Math.round((Date.parse(t)-Date.parse(st.last))/864e5):null;
  const result=rolloverStateWasm({
    state:{bs:st.bs,s:st.s,dt:st.dt,last:st.last,prot:st.prot,wid:st.wid,mc:st.mc},
    today:t,week:weekId(),month:monthKey(now),daysInMonth:daysIn(now),gapDays,maxHp:MAX_HP
  });
  Object.assign(st,result.patch);
  for(const [month,medal] of Object.entries(result.medals))st.medals[month]=medal;
  if(result.dayChanged)today=t;
  if(result.changed)save();
  return result.changed;
}
rollover();
// Migración: lo ganado hoy antes de existir el historial se anota en el día de hoy; se descarta lo de hace más de ~3 años.
{const migrated=migrateXpHistoryWasm({state:{xt:st.xt,xh:st.xh},today:dkey(),cutoff:dkey(new Date(Date.now()-1100*864e5))});st.xh=migrated.history}
// Pase de batalla de la temporada (mes actual). Se reinicia solo al cambiar de mes.
export const pass=()=>{
  const result=ensureBattlePass({pass:st.bp,month:monthKey(),xp:st.xp});
  if(result.reset)st.bp=result.pass;
  return st.bp;
};
export const infinite=()=>!!pass().prem;   // el pase Élite da vidas ilimitadas
