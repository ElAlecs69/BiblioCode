// Ciclos de liga de 5 días. El SERVIDOR decide ascensos, descensos y puestos con personas reales; aquí solo se refleja su estado:
//   st.lg = nivel (liga·3 + división) · st.wk = EXP del ciclo · st.cy = ciclo actual · st.lres = resultado pendiente de mostrar.
// Los ciclos se cuentan en días UTC desde 1970 (igual para todo el mundo).
import {st,save} from '../../core/store.js';
import {LEAGUES} from '../../data/leagues.js';
import {api} from '../../services/api.js';
import {setLeague} from '../../services/social.js';
import {isGuest} from '../auth/session.js';
export const DAYS=5,MAXLV=LEAGUES.length*3-1;
const DAY=864e5;
export const cycleId=(t=Date.now())=>Math.floor(t/DAY/DAYS);
export const cycleEnd=()=>(cycleId()+1)*DAYS*DAY;
export const cycleFrac=()=>Math.min(1,Math.max(0,1-(cycleEnd()-Date.now())/(DAYS*DAY)));
export const timeLeft=()=>{const ms=Math.max(0,cycleEnd()-Date.now()),d=Math.floor(ms/DAY),h=Math.floor(ms%DAY/36e5),m=Math.floor(ms%36e5/6e4);return d?`${d} d ${h} h`:h?`${h} h ${m} min`:`${m} min`};
export const level=()=>Math.max(0,Math.min(MAXLV,st.lg||0));
// Pide al servidor mi liga al día (si el ciclo cambió, la liquida). Devuelve true si hay un resultado nuevo que mostrar.
let busy=false;
export async function settleLeague(){
  if(isGuest()||busy)return false;busy=true;
  try{
    const v=await api.get('/api/league',{quiet401:false});
    setLeague(v);
    const same=st.cy===v.cycle.id;
    st.lg=v.level;st.cy=v.cycle.id;st.wk=same?Math.max(st.wk||0,v.cycleXp):v.cycleXp;
    let fresh=false;
    if(v.result&&(!st.lres||st.lres.cycle!==v.result.cycle)){st.lres=v.result;fresh=true}
    save();
    if(fresh)document.dispatchEvent(new CustomEvent('league:result'));
    return fresh;
  }catch{return false}finally{busy=false}
}
// Mi grupo de esta semana: personas reales (nunca simuladas), ya ordenadas por EXP del ciclo.
export const groupRows=()=>null;
