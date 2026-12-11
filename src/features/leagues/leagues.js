import {st} from '../../core/store.js';
import {LEAGUES} from '../../data/leagues.js';
import {cycleFrac,timeLeft,DAYS,settleLeague} from './cycle.js';
import {COUNTRIES,countryOf,flag} from '../../data/countries.js';
import {board,loadBoard,myGroup,isBlocked,myCountry} from '../../services/social.js';
import {isGuest} from '../auth/session.js';
import {renderGate} from '../auth/gate.js';
import {badge} from './badges.js';
import {standing} from './standing.js';
import {esc,fmt,ava,fl} from '../social/ui.js';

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
  return `<div class="sec">CICLO DE ${DAYS} DÍAS · TERMINA EN ${timeLeft().toUpperCase()}</div><div class="rks">`+rows.map((r,i)=>(PROMOTE&&i===PROMOTE?'<div class="zone up">▲ ZONA DE ASCENSO ▲</div>':'')+(DEMOTE&&i===N-DEMOTE?'<div class="zone down">▼ ZONA DE DESCENSO ▼</div>':'')
    +`<button class="rk rkb${r.me?' me':''}" data-player="${r.id}"><span class="n ${i<PROMOTE?'up':DEMOTE&&i>=N-DEMOTE?'down':''}">${i+1}</span>${ava(r.n)}<span class="nm">${esc(r.me?'Tú':r.n)}</span><b>⚡ ${r.xp}</b></button>`).join('')+'</div>'+(N<5?'<p class="mu note">Tu grupo se va llenando con personas reales que empiezan en tu liga. Mientras tanto, los ascensos y descensos se ajustan al tamaño del grupo.</p>':'');
};
const MEDAL=['🥇','🥈','🥉'];
const row=(r)=>{const p=r.p;return `<button class="rk rkb${p.me?' me':''}" data-player="${esc(p.id)}"><span class="n">${r.rank<=3?MEDAL[r.rank-1]:r.rank}</span>${ava(p.name)}<span class="nm">${esc(p.me?'Tú':p.name)} ${fl(p.country)}</span><b>⚡ ${fmt(r.val)}</b></button>`};
function ranking(myLi){
  const li=R.li??myLi,country=R.country||myCountry(),world=R.tab==='world';
  const B=board(),rows=B.rows,L=LEAGUES[li],mine=B.me&&B.me.rank?{rank:B.me.rank+(B.me.capped?0:0)}:null;
  const chips=LEAGUES.map((l,i)=>`<button class="lgc${i===li?' on':''}" data-li="${i}" aria-pressed="${i===li}" title="Liga ${l.name}">${badge(l,i,46)}<small>${l.name}</small></button>`).join('');
  const ctl=`${world?'':`<label class="cpick">País <select id="rk-c" aria-label="País">${COUNTRIES.map(c=>`<option value="${c.code}"${c.code===country?' selected':''}>${flag(c.code)} ${c.name}</option>`).join('')}</select></label>`}
<div class="seg sm" role="tablist" aria-label="Ordenar por"><button class="${R.metric==='total'?'sel':''}" data-met="total">EXP TOTAL</button><button class="${R.metric==='wk'?'sel':''}" data-met="wk">ESTA SEMANA</button></div>`;
  const shown=rows,cut=mine&&!rows.some(r=>r.p.me);
  return `<div class="lgsel" role="group" aria-label="Elegir liga">${chips}</div><div class="rkctl">${ctl}</div>
<div class="sec">${world?'🌎 MUNDIAL':`${flag(country)} ${esc(countryOf(country).name).toUpperCase()}`} · LIGA ${L.name.toUpperCase()}</div>
<p class="rksum mu">${rows.length?`${B.me?.rank?`Tu puesto: <b>#${fmt(B.me.rank)}${B.me.capped?'+':''}</b>`:li===myLi?'Aún sin EXP en esta clasificación':'Tú estás en otra liga'}`:''}</p>
<div class="rks">${shown.length?shown.map(r=>row(r)).join(''):`<p class="aempty">Nadie en esta liga todavía${world?'':' en este país'}.</p>`}
${cut?`<div class="zone">· · ·</div>${row({p:{id:'me',name:'Tú',country:myCountry(),me:1},rank:mine.rank,val:B.me.xp})}`:''}</div>${B.error?'<p class="aempty">No se pudo cargar el ranking. Inténtalo de nuevo.</p>':''}${B.hasMore?`<button class="pbtn more" data-more>VER MÁS</button>`:''}`;
}
export async function renderLeagues(root){
  if(isGuest())return renderGate(root,'Las ligas son para quienes tienen perfil','Estás probando BiblioCode sin cuenta. Regístrate o ingresa para competir en una liga con personas reales.');
  const s=standing();
  await settleLeague();
  const steps=LEAGUES.map((l,i)=>`<div class="step${i>s.i?' locked':''}${i===s.i?' me':''}" style="--n:${i}"><div class="you">${i===s.i?'TÚ ESTÁS AQUÍ':'&nbsp;'}</div><div class="bd">${badge(l,i,i===s.i?110:92)}</div><h3>${l.name}</h3><small>${i===s.i?'DIV. '+s.div:'&nbsp;'}</small><div class="ped"></div></div>`).join('');
  root.innerHTML=`<h1 class="ph">Ligas</h1>
<div class="lead"><div class="lb bd">${badge(s.league,s.i,120)}</div><div style="flex:1"><h2>Liga ${s.league.name} · División ${s.div}</h2>
<p>El ciclo de ${DAYS} días termina en <b>${timeLeft()}</b>. Compites con personas reales: al final, los <b>${zones().promote} primeros</b> ascienden, el resto se mantiene y los últimos ${zones().demote} descienden.</p><div class="bar"><i style="width:${Math.round(cycleFrac()*100)}%"></i></div>
<div class="divs">${['III','II','I'].map(d=>`<span class="dv${d===s.div?' on':''}">${d}</span>`).join('')}</div></div></div>
<div class="stairs">${steps}</div>
<div class="seg tabs3" role="tablist" aria-label="Clasificación">${[['group','MI GRUPO'],['world','🌎 MUNDIAL'],['country',`${flag(myCountry())} NACIONAL`]].map(([k,t])=>`<button role="tab" aria-selected="${R.tab===k}" class="${R.tab===k?'sel':''}" data-tab="${k}">${t}</button>`).join('')}</div>
<div id="rk-area"></div>`;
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
