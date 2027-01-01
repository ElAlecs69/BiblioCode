import {st} from '../../core/store.js';
import {LEAGUES} from '../../data/leagues.js';
import {cycleFrac,timeLeft,DAYS,settleLeague} from './cycle.js';
import {COUNTRIES,countryOf,flag} from '../../data/countries.js';
import {board,loadBoard,myGroup,isBlocked,myCountry} from '../../services/social.js';
import {isGuest} from '../auth/session.js';
import {renderGate} from '../auth/gate.js';
import {badge} from './badges.js';
import {standing} from './standing.js';
import {fmt,ava,fl} from '../social/ui.js';
import {renderLeagues as renderLeaguesHtml,renderLeagueGroup,renderLeagueBoard} from '../../wasm/client-logic.js';

// Estado de la clasificación: pestaña (group|world|country), liga elegida, país, métrica y cuántas filas se ven.
const R={tab:'group',li:null,country:null,metric:'total',n:50};
// Grupo semanal: personas REALES del mismo nivel (hasta 30). Los bloqueados no aparecen. Sin grupo cargado: solo yo.
export function rankings(){
  const g=myGroup();
  if(!g)return [{id:'me',n:'Tú',xp:st.wk||0,me:1}];
  return g.members.filter(m=>m.me||!isBlocked(m.id)).map(m=>({id:m.id,n:m.name,xp:m.me?Math.max(m.xp,st.wk||0):m.xp,me:m.me}));
}
export const zones=()=>{const g=myGroup();return {promote:g?.promote??5,demote:g?.demote??3}};

const group=()=>{
  const rows=rankings(),N=rows.length,{promote:PROMOTE,demote:DEMOTE}=zones();
  return renderLeagueGroup({
    days:DAYS,timeLeft:timeLeft(),promote:PROMOTE,demote:DEMOTE,
    rows:rows.map(r=>({id:r.id,name:r.n,xp:fmt(r.xp),me:!!r.me,avatarHtml:ava(r.n)}))
  });
};
function ranking(myLi){
  const li=R.li??myLi,country=R.country||myCountry(),world=R.tab==='world';
  const B=board(),rows=B.rows,L=LEAGUES[li],mine=B.me&&B.me.rank?{rank:B.me.rank+(B.me.capped?0:0)}:null;
  const cut=mine&&!rows.some(r=>r.p.me);
  return renderLeagueBoard({
    world,metric:R.metric,countryName:countryOf(country).name,countryFlagHtml:flag(country),
    league:L.name,hasRank:!!B.me?.rank,meRank:B.me?.rank?fmt(B.me.rank):'',
    capped:!!B.me?.capped,myLeague:li===myLi,
    leagues:LEAGUES.map((league,i)=>({name:league.name,index:i,selected:i===li,badgeHtml:badge(league,i,46)})),
    countries:COUNTRIES.map(item=>({code:item.code,name:item.name,selected:item.code===country,flagHtml:flag(item.code)})),
    rows:rows.map(r=>({
      id:r.p.id,name:r.p.name,me:!!r.p.me,
      rankLabel:r.rank<=3?['🥇','🥈','🥉'][r.rank-1]:fmt(r.rank),
      avatarHtml:ava(r.p.name),flagHtml:fl(r.p.country),value:fmt(r.val)
    })),
    emptyText:`Nadie en esta liga todavía${world?'':' en este país'}`,
    cut:!!cut,
    cutRow:cut?{
      id:'me',name:'Tú',me:true,rankLabel:fmt(mine.rank),
      avatarHtml:ava('Tú'),flagHtml:fl(myCountry()),value:fmt(B.me.xp)
    }:null,
    error:!!B.error,hasMore:!!B.hasMore
  });
}
export async function renderLeagues(root){
  if(isGuest())return renderGate(root,'Las ligas son para quienes tienen perfil','Estás probando BiblioCode sin cuenta. Regístrate o ingresa para competir en una liga con personas reales.');
  const s=standing();
  await settleLeague();
  const zonesNow=zones();
  root.innerHTML=renderLeaguesHtml({
    league:s.league.name,division:s.div,days:DAYS,timeLeft:timeLeft(),
    promote:zonesNow.promote,demote:zonesNow.demote,
    cyclePercent:Math.round(cycleFrac()*100),
    badgeHtml:badge(s.league,s.i,120),
    divisions:['III','II','I'].map(name=>({name,selected:name===s.div})),
    steps:LEAGUES.map((league,i)=>({
      index:i,name:league.name,locked:i>s.i,me:i===s.i,
      division:s.div,badgeHtml:badge(league,i,i===s.i?110:92)
    })),
    tabs:[
      {key:'group',labelHtml:'MI GRUPO',selected:R.tab==='group'},
      {key:'world',labelHtml:'🌎 MUNDIAL',selected:R.tab==='world'},
      {key:'country',labelHtml:`${flag(myCountry())} NACIONAL`,selected:R.tab==='country'}
    ]
  });
  const area=root.querySelector('#rk-area');
  const params=()=>({scope:R.tab==='world'?'world':'country',country:R.country||myCountry(),li:R.li??s.i,metric:R.metric});
  const reload=async(offset=0)=>{if(R.tab==='group'){paint();return}area.innerHTML='<p class="aempty">Cargando…</p>';await loadBoard({...params(),offset});paint()};
  const paint=()=>{
    area.innerHTML=R.tab==='group'?group():ranking(s.i);
    const sel=area.querySelector('#rk-c');if(sel)sel.onchange=e=>{R.country=e.target.value;reload(0)};
  };
  reload(0);
  root.onclick=async e=>{
    const t=e.target.closest('[data-tab],[data-li],[data-met],[data-more]');if(!t)return;
    const d=t.dataset;
    if(d.tab){R.tab=d.tab;R.n=50;if(d.tab==='country')R.country=myCountry();root.querySelectorAll('[data-tab]').forEach(b=>{const on=b.dataset.tab===R.tab;b.classList.toggle('sel',on);b.setAttribute('aria-selected',on)})}
    else if(d.li!==undefined){R.li=+d.li;R.n=50}
    else if(d.met){R.metric=d.met;R.n=50}
    else if(d.more!==undefined){await loadBoard({...params(),offset:board().rows.length});paint();return}
    reload(0);
  };
}
export const focusLeague=root=>root.querySelector('.step.me')?.scrollIntoView({inline:'center',block:'nearest'});
