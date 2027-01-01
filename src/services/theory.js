// Estado y persistencia de las tarjetas siguen en el cliente; su modelo y planificación se calculan en Rust/WASM.
import {st,save} from '../core/store.js';
import {
  freshTheoryCard as freshTheoryCardWasm,
  theoryCard as theoryCardWasm,
  reviewTheoryCard,
  buildTheorySession as buildTheorySessionWasm,
  countTheory as countTheoryWasm
} from '../wasm/client-logic.js';

const DAY=86400000;
export const GRADES=[{g:1,label:'Otra vez',hint:'No lo recordaba'},{g:2,label:'Difícil',hint:'Con mucho esfuerzo'},{g:3,label:'Bien',hint:'Lo recordé'},{g:4,label:'Fácil',hint:'Sin dudar'}];

const store=()=>{st.theory&&typeof st.theory==='object'||(st.theory={cards:{}});st.theory.cards||(st.theory.cards={});return st.theory.cards};
const optionsFor=({size=8,maxNew=4,now=Date.now(),events=st.learning?.events,completed=st.pl,weak=new Map(),cards=store()}={})=>({
  size,maxNew,now,events:events||[],completed:completed||{},
  weak:weak instanceof Map?Object.fromEntries(weak):weak||{},cards
});

export const freshCard=()=>freshTheoryCardWasm();
export const review=(card,grade,now=Date.now())=>reviewTheoryCard(card,grade,now);
export const toCard=exercise=>theoryCardWasm(exercise);

export function buildTheorySession(course,bank,options={}){
  return buildTheorySessionWasm({course,bank,...optionsFor(options)});
}

export function countTheory(course,bank,options={}){
  return countTheoryWasm({course,bank,...optionsFor(options)});
}

export function gradeCard(id,grade,now=Date.now()){
  const cards=store();cards[id]=review(cards[id],grade,now);save();return cards[id];
}
