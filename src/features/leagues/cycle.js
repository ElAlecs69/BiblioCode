// Ciclos de liga de 5 días. El SERVIDOR decide ascensos, descensos y puestos con personas reales; aquí solo se refleja su estado:
//   st.lg = nivel (liga·3 + división) · st.wk = EXP del ciclo · st.cy = ciclo actual · st.lres = resultado pendiente de mostrar.
// Los ciclos se cuentan en días UTC desde 1970 (igual para todo el mundo).
import {st,save} from '../../core/store.js';
import {LEAGUES} from '../../data/leagues.js';
import {api} from '../../services/api.js';
import {setLeague} from '../../services/social.js';
import {isGuest} from '../auth/session.js';
import {leagueCycle} from '../../wasm/client-logic.js';
export const DAYS=5,MAXLV=LEAGUES.length*3-1;
const cycleAt=(now=Date.now())=>leagueCycle({now,level:st.lg||0});
export const cycleId=(now=Date.now())=>cycleAt(now).id;
export const cycleEnd=()=>cycleAt().end;
export const cycleFrac=()=>cycleAt().fraction;
export const timeLeft=()=>cycleAt().timeLeft;
export const level=()=>cycleAt().level;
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
