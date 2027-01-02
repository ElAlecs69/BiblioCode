import {st,save} from '../../core/store.js';
import {ACH,DIFFS} from '../../data/achievements.js';
import {statsFor} from './stats.js';
import {achievementStatus,evaluateAchievements} from '../../wasm/client-logic.js';

const statusFor=(a,ctx={},stats)=>achievementStatus({
  achievement:a,stats:stats||statsFor(st),state:st,context:contextFor(ctx),
  achievementCount:ACH.length
});
export const valueOf=(a,stats)=>a.key?statusFor(a,{},stats).value:0;
const contextFor=ctx=>{
  const context={...ctx};
  if(ctx.now instanceof Date){
    context.month=ctx.now.getMonth()+1;
    context.day=ctx.now.getDate();
    context.hour=ctx.now.getHours();
    context.minute=ctx.now.getMinutes();
    context.weekday=ctx.now.getDay();
  }
  return context;
};
export const isDone=(a,ctx={},stats)=>statusFor(a,ctx,stats).done;
export const progressOf=(a,stats)=>a.key?statusFor(a,{},stats).progress:null;

const catalog=ACH.map(({id,key,n,rule,d})=>({id,key,n,rule,d}));
const byId=new Map(ACH.map(achievement=>[achievement.id,achievement]));
const stateKeys=new Set(['eggs','c','xp','bs','s','wr','ach','dc']);
function addRuleStateKeys(rule){
  if(!rule||typeof rule!=='object')return;
  if(typeof rule.path==='string')stateKeys.add(rule.path.split('.')[0]);
  for(const field of ['all','any'])if(Array.isArray(rule[field]))rule[field].forEach(addRuleStateKeys);
}
for(const achievement of ACH)addRuleStateKeys(achievement.rule);
const stateSnapshot=()=>Object.fromEntries([...stateKeys].filter(key=>key in st).map(key=>[key,st[key]]));

// Revisa el catálogo y aplica en Rust las gemas que puedan habilitar logros adicionales.
export function evaluate(ctx={}){
  const result=evaluateAchievements({
    state:stateSnapshot(),achievements:catalog,gems:DIFFS.map(difficulty=>difficulty.gems),
    context:contextFor(ctx),achievementCount:ACH.length,leagueIndex:statsFor(st).lg,now:Date.now()
  });
  const fresh=result.fresh.map(id=>byId.get(id)).filter(Boolean);
  if(fresh.length){
    st.ach=result.ach;st.g=result.g;st.c.gem=result.gem;
    save();document.dispatchEvent(new CustomEvent('ach:unlock',{detail:fresh}));
  }
  return fresh;
}
export const unlockedCount=()=>Object.keys(st.ach).length;
