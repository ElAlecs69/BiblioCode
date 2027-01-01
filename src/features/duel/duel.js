// Duelos 1vs1. El servidor decide todo (problema, tiempos, puntos); esta pantalla pide el estado, muestra cuentas regresivas con el reloj del
// servidor y envía respuestas. La respuesta de cada ronda se escribe como en clase (x^3/3 + C) y se muestra «interpretado como…» antes de enviar.
import {course} from '../../data/course.js';
import {st} from '../../core/store.js';
import * as D from '../../services/duels.js';
import {loadFriends,player} from '../../services/social.js';
import {previewDuelExpression,renderDuel as renderDuelView} from '../../wasm/client-logic.js';
import {sfx} from '../../core/audio.js';
import {toast} from '../../ui/toast.js';

const mmss=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};

let timer=0,clock=0,gen=0;
const S={programs:[],programId:null,tier:1,cur:null,hist:null,friends:[],dismissed:null,msg:'',busy:false,sig:'',pick:false};
export function stopDuel(){clearInterval(timer);clearInterval(clock);timer=clock=0;gen++}

const hidden=root=>!root.isConnected||root.classList.contains('hide');

export async function renderDuel(root,{onBack}){
  stopDuel();const my=gen;
  root.innerHTML=renderDuelView({view:'loading'});
  root.onclick=e=>handle(e,root,onBack);
  root.onkeydown=e=>{if(e.key==='Enter'&&e.target.id==='du-ans'){e.preventDefault();submit(root)}};
  root.oninput=e=>{if(e.target.id==='du-ans')showPreview(root)};
  const [cat,cur]=await Promise.all([D.catalog(),D.current(),loadFriends()]);
  if(my!==gen)return;
  if(!cat.ok){root.innerHTML=renderDuelView({view:'error',message:cat.why});return}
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
  const friends=S.friends.map(f=>({
    id:f.id,name:f.name,initial:f.name[0]||'?',
    avatarColor:[...f.name].reduce((a,x)=>a+x.charCodeAt(0)*17,0)%360
  }));
  root.innerHTML=renderDuelView({
    duel:d||null,current:S.cur||{},programs:S.programs,programId:S.programId,
    tier:S.tier,message:S.msg,pick:S.pick,friends,history:S.hist,
    serverNow:D.serverTime()
  });
  const a=root.querySelector('#du-ans');if(a){a.value=keep;if(focus)a.focus();showPreview(root)}
  tickClock(root);
}

function tickClock(root){
  const now=D.serverTime();
  root.querySelectorAll('[data-until]').forEach(el=>{const left=+el.dataset.until-now;el.textContent=el.dataset.fmt==='n'?String(Math.max(0,Math.ceil(left/1000))):mmss(left)});
  root.querySelectorAll('[data-since]').forEach(el=>{el.textContent='buscando hace '+mmss(now-+el.dataset.since)});
  const d=S.cur?.duel,btn=root.querySelector('#du-send');
  if(btn&&d?.lockedUntil&&d.lockedUntil<=now&&btn.disabled){btn.disabled=false;btn.textContent='ENVIAR'}
}
function showPreview(root){
  const a=root.querySelector('#du-ans'),p=root.querySelector('#du-prev');if(!a||!p)return;
  const r=previewDuelExpression(a.value);p.textContent=!a.value.trim()?'':r.ok?'Se lee: '+r.text:r.error;p.classList.toggle('bad',!!a.value.trim()&&!r.ok);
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
