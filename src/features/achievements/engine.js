import {st,save,addGems} from '../../core/store.js';
import {ACH,DIFFS} from '../../data/achievements.js';
import {STATS} from './stats.js';

export const valueOf=a=>a.key?STATS[a.key](st):0;
export const isDone=(a,ctx)=>a.test?!!a.test(st,ctx):valueOf(a)>=a.n;
export const progressOf=a=>a.key?{v:Math.min(valueOf(a),a.n),n:a.n}:null;

// Revisa todo el catálogo. Los logros nuevos dan 💎 (que a su vez puede desbloquear otros: se repite).
export function evaluate(ctx={}){
  const fresh=[];
  for(let pass=0;pass<5;pass++){
    let any=false;
    for(const a of ACH){
      if(st.ach[a.id]||!isDone(a,ctx))continue;
      st.ach[a.id]=Date.now();addGems(DIFFS[a.d].gems);fresh.push(a);any=true;
    }
    if(!any)break;
  }
  if(fresh.length){save();document.dispatchEvent(new CustomEvent('ach:unlock',{detail:fresh}))}
  return fresh;
}
export const unlockedCount=()=>Object.keys(st.ach).length;
