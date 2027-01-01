// Clanes: explorar, crear, unirse (máx. 50 miembros), invitar y salir. La lógica y el límite viven en services/social.js.
import {st} from '../../core/store.js';
import {clans,clanById,myClan,myClanId,loadClans,loadClan,loadCandidates,loadInvites,myInvites,acceptInvite,declineInvite,joinClan,leaveClan,createClan,inviteCandidates,invite,kick,isFriend,CLAN_MAX} from '../../services/social.js';
import {isGuest} from '../auth/session.js';
import {renderGate} from '../auth/gate.js';
import {toast} from '../../ui/toast.js';
import {setRole} from '../../services/clan-extras.js';
import {mountChat,mountWar,stopPanels} from './panels.js';
import {fmt,ava,fl} from '../social/ui.js';
import {renderClans as renderClansHtml} from '../../wasm/client-logic.js';

const EMOJIS=['🛡️','🐂','🔥','📐','∫','🧮','🌙','⚡','🦛','🍎','🏺','🚀'],COLORS=['#1cb0f6','#58cc02','#ce82ff','#ff9600','#ff4b4b','#2b70c9'];
// tab: mine|explore · open: id del clan abierto en Explorar · modal: create|invite|leave · draft: formulario de creación
const C={sub:'members',tab:'mine',open:null,q:'',onlyOpen:false,modal:null,draft:{emoji:EMOJIS[0],color:COLORS[0]},err:'',iq:''};
export const openClan=id=>{C.tab='explore';C.open=id;C.modal=null};

const clanData=(clan,{open=false,sub=C.sub}={})=>{
  const members=clan.members.map(member=>({...member,wk:member.xp})).sort((a,b)=>b.wk-a.wk);
  return {
    id:clan.id,name:clan.name,description:clan.desc||'Sin descripción',
    emoji:clan.emoji,color:clan.color,n:clan.n,max:CLAN_MAX,full:!!clan.full,
    mine:!!clan.mine,leader:clan.leader==='me',open,
    alreadyInClan:!!myClanId(),
    weeklyXp:fmt(clan.wk),
    created:new Date(clan.created).toLocaleDateString(document.documentElement.lang||'es-MX',{month:'long',year:'numeric'}),
    occupancy:clan.n/CLAN_MAX*100,sub,
    members:members.map((member,index)=>({
      id:member.id,name:member.name,me:!!member.me,leader:!!member.leader,
      role:member.role,rank:index+1,avatarHtml:ava(member.name),
      flagHtml:fl(member.country),weeklyXp:fmt(member.wk)
    }))
  };
};
const inviteData=()=>myInvites().map(invite=>({
  id:invite.id,inviter:invite.inviter,max:CLAN_MAX,
  clan:{...invite.clan,max:CLAN_MAX}
}));
const clanListData=()=>clans({q:C.q,open:C.onlyOpen}).map(clan=>({
  ...clan,max:CLAN_MAX,weeklyXp:fmt(clan.wk)
}));
const candidateData=()=>inviteCandidates().map(person=>({
  id:person.id,name:person.name,avatarHtml:ava(person.name),
  flagHtml:fl(person.country),friend:!!(person.friend||isFriend(person.id))
}));

export async function renderClans(root,cb={},fetch=true){
  if(isGuest())return renderGate(root,'Los clanes son para quienes tienen perfil','Estás probando BiblioCode sin cuenta. Regístrate o ingresa para crear o unirte a un clan.');
  stopPanels();
  const again=(f=false)=>renderClans(root,cb,f);
  if(fetch){
    await Promise.all([loadClans({q:C.q,open:C.onlyOpen}),loadInvites()]);
    const id=C.open||myClanId();if(id)await loadClan(id);
  }
  const mine=myClan();
  let body='list',viewClan=null;
  if(C.open){
    viewClan=clanById(C.open);
    if(viewClan)body='detail';
    else C.open=null;
  }
  if(!C.open&&C.tab==='mine'){
    viewClan=mine;
    body=mine?'detail':'empty';
  }
  const inviteClan=C.modal==='invite'?clanById('mine'):null;
  root.innerHTML=renderClansHtml({
    body,tab:C.tab,open:!!C.open,hasMine:!!mine,max:CLAN_MAX,
    query:C.q,onlyOpen:C.onlyOpen,
    clans:body==='list'?clanListData():[],
    clan:viewClan?clanData(viewClan,{open:!!C.open}):null,
    invites:body==='empty'?inviteData():[],
    modal:C.modal==='leave'&&!mine?'':C.modal,
    createModal:{
      name:C.draft.name||'',description:C.draft.desc||'',
      emoji:C.draft.emoji,color:C.draft.color,error:C.err,
      emojis:EMOJIS,colors:COLORS,max:CLAN_MAX
    },
    inviteModal:inviteClan?{
      members:inviteClan.n,max:CLAN_MAX,query:C.iq,
      full:!!inviteClan.full,error:C.err,candidates:candidateData()
    }:null,
    leaveModal:mine?{name:mine.name,leader:mine.leader==='me'}:null
  });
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
