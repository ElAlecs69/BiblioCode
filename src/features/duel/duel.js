// Duelos 1vs1. El servidor decide todo (problema, tiempos, puntos); esta pantalla pide el estado, muestra cuentas regresivas con el reloj del
// servidor y envía respuestas. La respuesta de cada ronda se escribe como en clase (x^3/3 + C) y se muestra «interpretado como…» antes de enviar.
import {course} from '../../data/course.js';
import {st} from '../../core/store.js';
import * as D from '../../services/duels.js';
import {loadFriends,player} from '../../services/social.js';
import {preview} from '../../duel/expr.js';
import {sfx} from '../../core/audio.js';
import {toast} from '../../ui/toast.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const TIER=['','Básico','Medio','Avanzado'];

let timer=0,clock=0,gen=0;
const S={programs:[],programId:null,tier:1,cur:null,hist:null,friends:[],dismissed:null,msg:'',busy:false,sig:'',pick:false};
export function stopDuel(){clearInterval(timer);clearInterval(clock);timer=clock=0;gen++}

const programName=id=>S.programs.find(p=>p.id===id)?.name||id;
const hidden=root=>!root.isConnected||root.classList.contains('hide');

export async function renderDuel(root,{onBack}){
  stopDuel();const my=gen;
  root.innerHTML='<button class="plink back" data-a="back">← PRACTICAR</button><p class="mu du-load">Cargando duelos…</p>';
  root.onclick=e=>handle(e,root,onBack);
  root.onkeydown=e=>{if(e.key==='Enter'&&e.target.id==='du-ans'){e.preventDefault();submit(root)}};
  root.oninput=e=>{if(e.target.id==='du-ans')showPreview(root)};
  const [cat,cur]=await Promise.all([D.catalog(),D.current(),loadFriends()]);
  if(my!==gen)return;
  if(!cat.ok){root.innerHTML=`<button class="plink back" data-a="back">← PRACTICAR</button><p class="aempty">${esc(cat.why)}</p>`;return}
  S.programs=cat.programs;S.programId=S.programs.some(p=>p.id===course.id)?course.id:S.programs[0]?.id;
  S.friends=(st.fr||[]).map(id=>player(id)).filter(Boolean);
  apply(cur);await refreshHist();if(my!==gen)return;draw(root,true);
  timer=setInterval(()=>poll(root),1000);
  clock=setInterval(()=>tickClock(root),250);
}

function apply(cur){
  if(!cur?.ok)return;
  D.syncClock(cur.serverNow);S.cur=cur;
  if(cur.duel&&cur.duel.id===S.dismissed&&cur.duel.state!=='active')S.cur={...cur,duel:null};
}
async function poll(root){
  if(hidden(root)){stopDuel();return}
  if(S.busy)return;
  const my=gen,duel=S.cur?.duel;
  let r;
  if(duel&&(duel.state==='active'||duel.state==='pending')){const g=await D.get(duel.id);if(my!==gen)return;r=g.ok?{ok:1,serverNow:g.serverNow,duel:g,incoming:S.cur.incoming,queue:null}:null}
  else{if(S.cur?.queue||S.cur?.incoming?.length||!S.cur?.duel)r=await D.current();else return}
  if(my!==gen||!r)return;
  if(r.ok===1&&r.duel&&!r.queue&&duel){D.syncClock(r.serverNow);S.cur={...S.cur,duel:r.duel}}else apply(r);
  draw(root,false);
}

const sigOf=()=>{const c=S.cur,d=c?.duel;return [d?.id,d?.state,d?.phase,d?.round,d?.you?.score,d?.opponent?.score,d?.lockedUntil,d?.attemptsLeft,c?.queue?1:0,c?.incoming?.length,S.msg,S.pick,S.programId,S.tier].join('|')};
function draw(root,force){
  const sig=sigOf();if(!force&&sig===S.sig)return;S.sig=sig;
  const keep=root.querySelector('#du-ans')?.value||'',focus=document.activeElement?.id==='du-ans';
  const d=S.cur?.duel;
  root.innerHTML='<button class="plink back" data-a="back">← PRACTICAR</button>'+(d?duelHtml(d):lobbyHtml());
  const a=root.querySelector('#du-ans');if(a){a.value=keep;if(focus)a.focus();showPreview(root)}
  tickClock(root);
}

// ───────────── lobby ─────────────
function lobbyHtml(){
  const c=S.cur||{},prog=S.programs.find(p=>p.id===S.programId);
  const incoming=(c.incoming||[]).map(i=>`<div class="du-inc"><span>⚔️ <b>${esc(i.from)}</b> te reta · ${esc(programName(i.courseId))} · ${TIER[i.tier]}</span><button class="pbtn sm" data-a="accept" data-id="${i.id}">Aceptar</button><button class="pbtn sm" data-a="decline" data-id="${i.id}">✕</button></div>`).join('');
  if(c.queue)return `<h1 class="ph">Duelo 1vs1</h1>${incoming}<div class="du-wait"><div class="cbig">🔎</div><h2>Buscando rival…</h2><p class="mu">${esc(programName(c.queue.courseId))} · ${TIER[c.queue.tier]} · <span data-since="${c.queue.since}"></span></p><button class="pbtn wide" data-a="unqueue">CANCELAR</button></div>`;
  if(!S.programs.length)return '<p class="aempty">Aún no hay duelos disponibles.</p>';
  const rec=S.hist;
  return `<h1 class="ph">Duelo 1vs1</h1>${incoming}
  <p class="mu du-intro">Los dos reciben el mismo problema de tu programa. Gana cada punto quien lo resuelva primero; el mejor de 3 se lleva el duelo. Si fallas, esperas unos segundos antes de intentar otra vez.</p>
  <div class="sec">PROGRAMA</div><div class="du-chips">${S.programs.map(p=>`<button class="du-chip${p.id===S.programId?' sel':''}" data-a="prog" data-id="${esc(p.id)}">${p.badge} ${esc(p.name)}</button>`).join('')}</div>
  <div class="sec">NIVEL</div><div class="du-chips">${(prog?.tiers||[]).map(t=>`<button class="du-chip${t.tier===S.tier?' sel':''}" data-a="tier" data-id="${t.tier}"><b>${TIER[t.tier]}</b><small>${esc(t.label)}</small></button>`).join('')}</div>
  <p class="rerr" role="alert">${esc(S.msg)}</p>
  <button class="big wide" data-a="queue">⚔️ BUSCAR RIVAL</button>
  <button class="pbtn wide" data-a="friends">${S.pick?'OCULTAR AMIGOS':'RETAR A UN AMIGO'}</button>
  ${S.pick?`<div class="plist inv">${S.friends.length?S.friends.map(f=>`<div class="pf"><span class="av" style="background:hsl(${[...f.name].reduce((a,x)=>a+x.charCodeAt(0)*17,0)%360} 55% 45%)">${esc(f.name[0]||'?')}</span><div class="pn"><b>${esc(f.name)}</b></div><button class="pbtn sm" data-a="challenge" data-id="${esc(f.id)}">Retar</button></div>`).join(''):'<p class="aempty">Aún no tienes amigos. Agrégalos desde Ligas o desde su perfil.</p>'}</div>`:''}
  ${rec&&(rec.wins+rec.losses+rec.draws)?`<div class="sec">TUS ÚLTIMOS DUELOS · ${rec.wins}G ${rec.losses}P ${rec.draws}E</div><div class="du-hist">${rec.recent.map(h=>`<div class="du-h ${h.result}"><span>${h.result==='win'?'🏆':h.result==='lose'?'💥':'🤝'} vs ${esc(h.opponent)}</span><b>${h.you}–${h.them}</b></div>`).join('')}</div>`:''}`;
}

// ───────────── duelo ─────────────
function duelHtml(d){
  const head=`<div class="du-score"><div><small>TÚ</small><b>${d.you.score}</b></div><div class="du-vs">VS</div><div><small>${esc(d.opponent.name)}</small><b>${d.opponent.score}</b></div></div>
   <p class="mu du-meta">${esc(programName(d.courseId))} · ${TIER[d.tier]} · ${d.round>d.rounds.base?`desempate ${d.round-d.rounds.base}`:`problema ${Math.max(1,d.round)} de ${d.rounds.base}`}</p>`;
  if(d.state==='pending')return head+`<div class="du-wait"><div class="cbig">⏳</div><h2>Esperando a ${esc(d.opponent.name)}…</h2><p class="mu">El reto caduca en <span data-until="${d.expiresAt}"></span></p><button class="pbtn wide" data-a="cancel" data-id="${d.id}">CANCELAR RETO</button></div>`;
  if(d.state==='active'){
    if(d.phase==='countdown')return head+`<div class="du-wait"><h2>¡Prepárate!</h2><div class="du-big" data-until="${d.startsAt}" data-fmt="n"></div></div><button class="pbtn wide danger" data-a="forfeit" data-id="${d.id}">ABANDONAR</button>`;
    if(d.phase==='between')return head+`<div class="du-wait"><h2>${lastRoundText(d)}</h2><p class="mu">Siguiente problema en <b data-until="${d.nextStartsAt}" data-fmt="n"></b></p></div><button class="pbtn wide danger" data-a="forfeit" data-id="${d.id}">ABANDONAR</button>`;
    const p=d.problem,locked=d.lockedUntil&&d.lockedUntil>D.serverTime();
    return head+`<div class="du-play"><div class="du-timer">⏱ <b data-until="${d.endsAt}"></b></div><div class="du-prompt" role="heading" aria-level="2">${esc(p.prompt)}</div>
      <input id="du-ans" class="inp" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="${p.kind==='number'?'decimal':'text'}" placeholder="Tu respuesta" aria-label="Tu respuesta" aria-describedby="du-prev du-hint">
      <p class="du-prev" id="du-prev" aria-live="polite"></p><p class="mu du-hint" id="du-hint">${esc(p.hint)}</p>
      <p class="rerr" role="alert" id="du-msg">${esc(S.msg)}</p>
      <button class="big wide" data-a="send" id="du-send"${locked?' disabled':''}>${locked?'ESPERA…':'ENVIAR'}</button>
      <small class="mu">Intentos restantes: ${d.attemptsLeft}</small></div><button class="pbtn wide danger" data-a="forfeit" data-id="${d.id}">ABANDONAR</button>`;
  }
  const r=d.result,rounds=d.rounds.history.map(h=>`<span class="du-r ${h.winner||'none'}">${h.n}: ${h.winner==='you'?'tú '+(h.ms/1000).toFixed(1)+' s':h.winner==='opponent'?esc(d.opponent.name)+' '+(h.ms/1000).toFixed(1)+' s':'sin resolver'}</span>`).join('');
  const over={win:['🏆','¡Ganaste el duelo!'],lose:['💥','Perdiste esta vez'],draw:['🤝','Empate']}[r];
  return head+(over?`<div class="du-end ${r}"><div class="cbig">${over[0]}</div><h2>${over[1]}</h2><div class="du-rounds">${rounds}</div></div>`
    :`<div class="du-end"><div class="cbig">⌛</div><h2>${{declined:'Reto rechazado',cancelled:'Reto cancelado',expired:'El reto caducó'}[d.state]||'Duelo terminado'}</h2></div>`)+'<button class="big wide" data-a="again">LISTO</button>';
}
const lastRoundText=d=>{const h=d.rounds.history[d.rounds.history.length-1];return !h?'…':h.winner==='you'?'✅ ¡Punto para ti!':h.winner==='opponent'?`😬 Punto para ${esc(d.opponent.name)}`:'⌛ Nadie lo resolvió a tiempo'};

function tickClock(root){
  const now=D.serverTime();
  root.querySelectorAll('[data-until]').forEach(el=>{const left=+el.dataset.until-now;el.textContent=el.dataset.fmt==='n'?String(Math.max(0,Math.ceil(left/1000))):mmss(left)});
  root.querySelectorAll('[data-since]').forEach(el=>{el.textContent='buscando hace '+mmss(now-+el.dataset.since)});
  const d=S.cur?.duel,btn=root.querySelector('#du-send');
  if(btn&&d?.lockedUntil&&d.lockedUntil<=now&&btn.disabled){btn.disabled=false;btn.textContent='ENVIAR'}
}
function showPreview(root){
  const a=root.querySelector('#du-ans'),p=root.querySelector('#du-prev');if(!a||!p)return;
  const r=preview(a.value);p.textContent=!a.value.trim()?'':r.ok?'Se lee: '+r.text:r.error;p.classList.toggle('bad',!!a.value.trim()&&!r.ok);
}

// ───────────── acciones ─────────────
async function submit(root){
  const d=S.cur?.duel,a=root.querySelector('#du-ans');
  if(!d||d.phase!=='play'||!a||!a.value.trim()||S.busy)return;
  S.busy=true;const r=await D.answer(d.id,d.round,a.value.trim());S.busy=false;
  if(!r.ok){S.msg=r.why;return draw(root,true)}
  D.syncClock(r.duel.serverNow);S.cur={...S.cur,duel:r.duel};
  const msg={wrong:'Incorrecto. Revisa y vuelve a intentar.',invalid:r.message,late:'Esa ronda ya terminó.',early:'Todavía no empieza.',locked:r.message,over:'El duelo ya terminó.',correct:''}[r.outcome]||'';
  S.msg=msg;if(r.outcome==='correct'){sfx.ok?.();a.value=''}else if(r.outcome==='wrong')sfx.no?.();
  draw(root,true);
}
async function handle(e,root,onBack){
  const b=e.target.closest('[data-a]');if(!b)return;
  const a=b.dataset.a,id=b.dataset.id;
  const go=async f=>{if(S.busy)return;S.busy=true;const r=await f();S.busy=false;return r};
  if(a==='back'){stopDuel();return onBack()}
  if(a==='prog'){S.programId=id;S.tier=1;return draw(root,true)}
  if(a==='tier'){S.tier=+id;return draw(root,true)}
  if(a==='friends'){S.pick=!S.pick;return draw(root,true)}
  if(a==='send')return submit(root);
  if(a==='again'){S.dismissed=S.cur?.duel?.id;S.cur={...S.cur,duel:null};S.msg='';await refreshHist();return draw(root,true)}
  const r=await go(async()=>{
    if(a==='queue')return D.queueJoin(S.programId,S.tier);
    if(a==='unqueue')return D.queueLeave();
    if(a==='challenge')return D.challenge(id,S.programId,S.tier);
    if(a==='accept')return D.accept(id);
    if(a==='decline')return D.decline(id);
    if(a==='cancel')return D.cancel(id);
    if(a==='forfeit')return D.forfeit(id);
  });
  if(!r)return;
  if(!r.ok){S.msg=r.why;toast({icon:'⚔️',kicker:'DUELOS',title:'No se pudo',text:r.why})}
  else S.msg='';
  const cur=await D.current();apply(cur);
  if(r.ok&&(a==='accept'||a==='challenge')&&r.id){D.syncClock(r.serverNow);S.cur={...S.cur,duel:r}}
  if(r.ok&&a==='queue'&&r.matched){D.syncClock(r.duel.serverNow);S.cur={...S.cur,duel:r.duel,queue:null}}
  if(a==='forfeit'&&r.ok&&r.id){S.cur={...S.cur,duel:r}}
  S.pick=false;draw(root,true);
}
async function refreshHist(){const h=await D.history();S.hist=h.ok?h:null}
