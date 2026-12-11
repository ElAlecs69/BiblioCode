// Clanes: explorar, crear, unirse (máx. 50 miembros), invitar y salir. La lógica y el límite viven en services/social.js.
import {st} from '../../core/store.js';
import {clans,clanById,myClan,myClanId,loadClans,loadClan,loadCandidates,loadInvites,myInvites,acceptInvite,declineInvite,joinClan,leaveClan,createClan,inviteCandidates,invite,kick,isFriend,CLAN_MAX} from '../../services/social.js';
import {isGuest} from '../auth/session.js';
import {renderGate} from '../auth/gate.js';
import {countryOf,flag} from '../../data/countries.js';
import {toast} from '../../ui/toast.js';
import {setRole} from '../../services/clan-extras.js';
import {mountChat,mountWar,stopPanels} from './panels.js';
import {esc,fmt,ava,fl,modal} from '../social/ui.js';

const EMOJIS=['🛡️','🐂','🔥','📐','∫','🧮','🌙','⚡','🦛','🍎','🏺','🚀'],COLORS=['#1cb0f6','#58cc02','#ce82ff','#ff9600','#ff4b4b','#2b70c9'];
// tab: mine|explore · open: id del clan abierto en Explorar · modal: create|invite|leave · draft: formulario de creación
const C={sub:'members',tab:'mine',open:null,q:'',onlyOpen:false,modal:null,draft:{emoji:EMOJIS[0],color:COLORS[0]},err:'',iq:''};
export const openClan=id=>{C.tab='explore';C.open=id;C.modal=null};

const badgeHtml=(c,size=56)=>`<span class="cbadge" style="--cc:${c.color};width:${size}px;height:${size}px;font-size:${size*.5}px" aria-hidden="true">${c.emoji}</span>`;
const count=c=>`<span class="ccount${c.full?' full':''}">${c.n}/${CLAN_MAX}${c.full?' · LLENO':''}</span>`;

function detail(c,cb){
  const me=c.mine,leader=c.leader==='me',since=new Date(c.created).toLocaleDateString(document.documentElement.lang||'es-MX',{month:'long',year:'numeric'});
  const rows=c.members.map(m=>({...m,wk:m.xp})).sort((a,b)=>b.wk-a.wk);
  const act=me?`<div class="pact">${leader?`<button class="big blue wide" data-a="invite"${c.full?' disabled':''}>+ INVITAR</button>`:''}<button class="pbtn danger" data-a="leave">${leader?'DISOLVER CLAN':'SALIR DEL CLAN'}</button></div>`
    :`<div class="pact"><button class="big wide" data-a="join" data-id="${c.id}"${c.full||myClanId()?' disabled':''}>${c.full?'CLAN LLENO':myClanId()?'YA ESTÁS EN UN CLAN':'UNIRME AL CLAN'}</button></div>`;
  return `${C.open?'<button class="plink back" data-a="back">← CLANES</button>':''}
<div class="chead">${badgeHtml(c,84)}<div><h2>${esc(c.name)}</h2><p class="mu">${esc(c.desc||'Sin descripción')}</p><p class="cmeta">${count(c)} · ⚡ ${fmt(c.wk)} esta semana · Fundado ${since}</p></div></div>${act}
${me?`<div class="seg" role="tablist" aria-label="Secciones del clan">${[['members','MIEMBROS'],['chat','💬 CHAT'],['war','⚔️ GUERRA']].map(([k,l])=>`<button role="tab" aria-selected="${C.sub===k}" class="${C.sub===k?'sel':''}" data-sub="${k}">${l}</button>`).join('')}</div>`:''}
${me&&C.sub!=='members'?`<div id="cl-sub" class="cl-sub" data-panel="${C.sub}"></div>`:`<div class="sec">MIEMBROS · ${c.n}/${CLAN_MAX}</div>
<div class="bar cbar" aria-label="Ocupación del clan"><i style="width:${c.n/CLAN_MAX*100}%"></i></div>
<div class="rks">${rows.map((p,i)=>`<div class="rk rkb2"><button class="rk rkb${p.me?' me':''}" data-player="${esc(p.id)}"><span class="n">${i+1}</span>${ava(p.name)}<span class="nm">${esc(p.me?'Tú':p.name)} ${fl(p.country)} ${p.leader?'<i title="Fundador">👑</i>':p.role==='coleader'?'<i title="Colíder">⭐</i>':''}</span><b>⚡ ${fmt(p.wk)}</b></button>${leader&&!p.me?`<button class="pbtn sm" data-a="role" data-id="${esc(p.id)}" data-role="${p.role==='coleader'?'member':'coleader'}" title="${p.role==='coleader'?'Quitar colíder':'Nombrar colíder'}" aria-label="${p.role==='coleader'?'Quitar colíder a':'Nombrar colíder a'} ${esc(p.name)}">${p.role==='coleader'?'⭐✕':'⭐'}</button><button class="pbtn sm" data-a="kick" data-id="${esc(p.id)}" aria-label="Expulsar a ${esc(p.name)}">✕</button>`:''}</div>`).join('')}</div>`}`;
}

const invites=()=>myInvites().length?`<div class="sec">INVITACIONES</div><div class="clist">${myInvites().map(i=>`<div class="crow2">${badgeHtml(i.clan,46)}<span class="cnm2"><b>${esc(i.clan.name)}</b><small>${esc(i.inviter)} te invitó · ${i.clan.n}/${CLAN_MAX}</small></span><button class="pbtn sm" data-a="acc" data-id="${i.id}">Aceptar</button><button class="pbtn sm" data-a="dec" data-id="${i.id}">✕</button></div>`).join('')}</div>`:'';
function list(){
  const cs=clans({q:C.q,open:C.onlyOpen});
  return `<div class="cfilters"><input class="inp" id="cq" placeholder="Buscar clan…" value="${esc(C.q)}" autocomplete="off" aria-label="Buscar clan"><label class="rad"><input type="checkbox" id="co"${C.onlyOpen?' checked':''}><span>Solo con espacio</span></label></div>
<div class="sec">CLANES · POR EXP SEMANAL</div><div class="clist">${cs.length?cs.map((c,i)=>`<button class="crow2" data-open="${c.id}"><span class="n">${i+1}</span>${badgeHtml(c,46)}<span class="cnm2"><b>${esc(c.name)}${c.mine?' · TU CLAN':''}</b><small>${count(c)}</small></span><b class="mu">⚡ ${fmt(c.wk)}</b></button>`).join(''):'<p class="aempty">No hay clanes con ese nombre.</p>'}</div>`;
}

const createModal=()=>{const d=C.draft;return modal('Crear un clan',
  `<p class="mu note">Hasta ${CLAN_MAX} personas por clan. Serás el fundador.</p>
<label>Nombre<input class="inp" id="cnm" maxlength="24" value="${esc(d.name||'')}" placeholder="Ej. Los Integrales"></label>
<label>Descripción (opcional)<input class="inp" id="cds" maxlength="120" value="${esc(d.desc||'')}" placeholder="¿De qué trata tu clan?"></label>
<div class="pg"><span>Emblema</span>${EMOJIS.map(e=>`<button class="cat${d.emoji===e?' sel':''}" data-pick="emoji" data-v="${e}">${e}</button>`).join('')}</div>
<div class="pg"><span>Color</span>${COLORS.map(c=>`<button class="sw${d.color===c?' sel':''}" data-pick="color" data-v="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}</div>
<p class="rerr" role="alert">${esc(C.err)}</p><div class="prow"><button class="pbtn" data-a="cancel">Cancelar</button><button class="big" data-a="create">Crear clan</button></div>`,'Crear clan')};
function inviteModal(){
  const c=clanById('mine'),cand=inviteCandidates();
  return modal('Invitar al clan',`<p class="mu note">${c.n}/${CLAN_MAX} miembros. La persona invitada decide si acepta.</p>
<input class="inp" id="iq" placeholder="Buscar por nombre o usuario…" value="${esc(C.iq)}" autocomplete="off" aria-label="Buscar jugador">
<div class="plist inv">${cand.length?cand.map(p=>`<div class="pf">${ava(p.name)}<div class="pn"><b>${esc(p.name)} ${fl(p.country)}</b><small>${p.friend||isFriend(p.id)?'Tu amigo':'Sin clan'}</small></div><button class="pbtn sm" data-a="inv" data-id="${p.id}"${c.full?' disabled':''}>Invitar</button></div>`).join(''):'<p class="aempty">No hay jugadores sin clan con ese nombre.</p>'}</div>
<p class="rerr" role="alert">${esc(C.err)}</p><div class="prow"><button class="big" data-a="cancel">Listo</button></div>`,'Invitar');
}
const leaveModal=c=>modal(c.leader==='me'?`¿Disolver ${c.name}?`:`¿Salir de ${c.name}?`,
  `<p class="mu note">${c.leader==='me'?'Eres el fundador: al salir, el clan se disuelve para todos.':'Podrás unirte a otro clan cuando quieras.'}</p><div class="prow"><button class="pbtn" data-a="cancel">Cancelar</button><button class="big red" data-a="doleave">${c.leader==='me'?'Disolver':'Salir'}</button></div>`,'Salir del clan');

export async function renderClans(root,cb={},fetch=true){
  if(isGuest())return renderGate(root,'Los clanes son para quienes tienen perfil','Estás probando BiblioCode sin cuenta. Regístrate o ingresa para crear o unirte a un clan.');
  stopPanels();
  const again=(f=false)=>renderClans(root,cb,f);
  if(fetch){
    await Promise.all([loadClans({q:C.q,open:C.onlyOpen}),loadInvites()]);
    const id=C.open||myClanId();if(id)await loadClan(id);
  }
  const mine=myClan();
  let body;
  if(C.open){const c=clanById(C.open);body=c?detail(c,cb):(C.open=null,list())}
  else if(C.tab==='mine'){
    body=mine?detail(mine,cb):`<div class="cempty"><div class="cbig">🛡️</div><h2>Aún no tienes clan</h2><p class="mu">Estudia en equipo: un clan reúne hasta ${CLAN_MAX} personas y suma su EXP semanal.</p>
<button class="big wide" data-a="new">CREAR UN CLAN</button><button class="pbtn wide" data-tab="explore">EXPLORAR CLANES</button></div>${invites()}`;
  }else body=list();
  const tabs=C.open?'':`<div class="seg" role="tablist" aria-label="Clanes"><button role="tab" aria-selected="${C.tab==='mine'}" class="${C.tab==='mine'?'sel':''}" data-tab="mine">MI CLAN</button><button role="tab" aria-selected="${C.tab==='explore'}" class="${C.tab==='explore'?'sel':''}" data-tab="explore">EXPLORAR</button></div>${mine?'':'<button class="pbtn wide newc" data-a="new">+ CREAR CLAN</button>'}`;
  root.innerHTML=`<h1 class="ph">Clanes</h1>${tabs}${body}${C.modal==='create'?createModal():C.modal==='invite'?inviteModal():C.modal==='leave'&&mine?leaveModal(mine):''}`;
  const sub=root.querySelector('#cl-sub');
  if(sub&&mine)(C.sub==='chat'?mountChat:mountWar)(sub,{clanId:mine.id,role:mine.viewerRole||(mine.leader==='me'?'leader':'member')});
  const q=root.querySelector('#cq');
  let deb=0;
  if(q)q.oninput=e=>{C.q=e.target.value;const pos=e.target.selectionStart;clearTimeout(deb);deb=setTimeout(async()=>{await again(true);const n=root.querySelector('#cq');if(n){n.focus();n.setSelectionRange(pos,pos)}},300)};
  const co=root.querySelector('#co');if(co)co.onchange=e=>{C.onlyOpen=e.target.checked;again(true)};
  const iq=root.querySelector('#iq');
  if(iq)iq.oninput=e=>{C.iq=e.target.value;const pos=e.target.selectionStart;clearTimeout(deb);deb=setTimeout(async()=>{await loadCandidates(C.iq);await again();const n=root.querySelector('#iq');if(n){n.focus();n.setSelectionRange(pos,pos)}},300)};
  root.onclick=async e=>{
    if(e.target.classList.contains('pm')){C.modal=null;C.err='';return again()}
    const sb=e.target.closest('[data-sub]');if(sb&&sb.tagName==='BUTTON'){C.sub=sb.dataset.sub;return again()}
    const t=e.target.closest('[data-tab],[data-open],[data-a],[data-pick]');if(!t)return;
    const d=t.dataset,changed=()=>{cb.onChange?.();again(true)};
    if(d.tab){C.tab=d.tab;C.open=null;return again(true)}
    if(d.open){C.open=d.open;return again(true)}
    if(d.pick){grab(root);C.draft[d.pick]=d.v;return again()}
    const a=d.a;
    if(a==='back'){C.open=null;return again(true)}
    if(a==='new'){C.draft={emoji:EMOJIS[0],color:COLORS[0]};C.err='';C.modal='create';return again()}
    if(a==='cancel'){C.modal=null;C.err='';return changed()}
    if(a==='create'){grab(root);const r=await createClan(C.draft);if(!r.ok){C.err=r.why;return again()}
      C.modal=null;C.err='';C.tab='mine';C.open=null;toast({icon:C.draft.emoji,kicker:'CLAN CREADO',title:C.draft.name,text:`Invita hasta ${CLAN_MAX-1} personas más.`});return changed()}
    if(a==='join'){const r=await joinClan(d.id);if(!r.ok)toast({icon:'⚠️',kicker:'CLANES',title:'No se pudo unir',text:r.why});else{toast({icon:'🛡️',kicker:'CLANES',title:'¡Te uniste al clan!'});C.tab='mine';C.open=null}return changed()}
    if(a==='leave'){C.modal='leave';return again()}
    if(a==='doleave'){await leaveClan();C.modal=null;C.tab='mine';C.open=null;return changed()}
    if(a==='invite'){C.modal='invite';C.err='';C.iq='';await loadCandidates('');return again()}
    if(a==='inv'){const r=await invite(d.id);C.err=r.ok?'':r.why;return again()}
    if(a==='acc'){const r=await acceptInvite(d.id);if(!r.ok)toast({icon:'⚠️',kicker:'CLANES',title:'No se pudo unir',text:r.why});else toast({icon:'🛡️',kicker:'CLANES',title:'¡Te uniste al clan!'});C.tab='mine';return changed()}
    if(a==='dec'){await declineInvite(d.id);return again()}
    if(a==='kick'){await kick(d.id);return changed()}
    if(a==='role'){const r=await setRole(d.id,d.role);if(!r.ok)toast({icon:'⭐',kicker:'CLANES',title:'No se pudo cambiar el rol',text:r.why});return again(true)}
  };
}
function grab(root){const n=root.querySelector('#cnm'),s=root.querySelector('#cds');if(n)C.draft.name=n.value;if(s)C.draft.desc=s.value}
