import {st,today} from '../../core/store.js';
import {claimDailyQuest,syncDailyQuests,dailyQuests as dailyQuestsWasm} from '../../wasm/client-logic.js';

const D=()=>(st.dq.done||(st.dq.done={}),st.dq.got||(st.dq.got={}),st.dq);

export function todaysQuests(){
  return dailyQuestsWasm(st.dt||today,{xt:st.xt,dc:st.dc,dq:D()}).quests;
}
export const claimable=()=>todaysQuests().filter(q=>q.done&&!q.got).length;

// Marca desafíos completados, suma al desafío mensual y reparte la medalla. Se llama tras cada evento de progreso.
export function syncQuests(){
  const result=syncDailyQuests({
    state:{dq:st.dq,c:st.c,mc:st.mc,g:st.g},
    quests:todaysQuests().map(({slot,done})=>({slot,done})),
  });
  if(result.changed){
    Object.assign(st.dq,result.dq);
    Object.assign(st.c,result.c);
    st.mc=result.mc;
    st.g=result.g;
  }
  if(result.news)document.dispatchEvent(new CustomEvent('quest:done',{detail:{count:result.news}}));
  if(result.medal)document.dispatchEvent(new CustomEvent('month:done'));
  return result.news>0||result.medal;
}

export function claim(slot){
  const result=claimDailyQuest({
    state:{dq:st.dq,c:st.c,g:st.g},
    quests:todaysQuests().map(({slot,done,gems})=>({slot,done,gems})),
    slot
  });
  if(!result.claimed)return 0;
  Object.assign(st.dq,result.dq);
  Object.assign(st.c,result.c);
  st.g=result.g;
  return result.gems;
}
