import {LEAGUES} from '../../data/leagues.js';
import {level} from './cycle.js';
// Liga y división (III → II → I). Sin argumento: la del jugador, que SOLO cambia al terminar cada ciclo de 5 días (cycle.js).
// Con `xp`: la liga que corresponde a un total de EXP (se usa para mostrar a otras personas).
export function standing(xp){
  if(xp===undefined){const lv=level(),i=Math.floor(lv/3);return {lv,i,league:LEAGUES[i],next:LEAGUES[i+1],div:['III','II','I'][lv%3]}}
  let i=0;LEAGUES.forEach((l,k)=>{if(xp>=l.min)i=k});
  const league=LEAGUES[i],next=LEAGUES[i+1],span=(next?next.min:league.min+5000)-league.min,f=Math.min(2,Math.floor((xp-league.min)/span*3));
  return {lv:i*3+f,i,league,next,div:['III','II','I'][f]};
}
