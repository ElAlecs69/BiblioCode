// Perfil de otra persona (se abre al tocar un nombre en rankings, clanes o amigos).
import {avatar} from '../profile/profile.js';
import {badge} from '../leagues/badges.js';
import {profile,loadProfile,isFriend,addFriend,removeFriend,isBlocked,block,unblock,report,REPORT_REASONS} from '../../services/social.js';
import {countryOf,flag} from '../../data/countries.js';
import {track} from '../progress/track.js';
import {toast} from '../../ui/toast.js';
import {isGuest} from '../auth/session.js';
import {xpPanel,prefetchXp} from './xp.js';
import {fmt} from './ui.js';
import {renderPlayer as renderPlayerHtml} from '../../wasm/client-logic.js';

const V={id:null,gran:'day',modal:null};
export const openPlayer=id=>{V.id=id;V.gran='day';V.modal=null};
export const viewing=()=>V.id;

export async function renderPlayer(root,cb={},fresh=true){
  const again=()=>renderPlayer(root,cb,false);
  if(fresh){root.innerHTML=renderPlayerHtml({state:'loading'});await Promise.all([loadProfile(V.id),prefetchXp(V.id,'me')])}
  const p=profile(V.id);
  if(!p){root.innerHTML=renderPlayerHtml({state:'missing'});root.onclick=e=>{if(e.target.closest('[data-back]'))cb.onBack?.()};return}
  const blocked=p.blockedByMe,friend=p.following,c=countryOf(p.country);
  const since=new Date(p.createdAt).toLocaleDateString(document.documentElement.lang||'es-MX',{month:'long',year:'numeric'});
  const lg=p.league,rk=p.ranks;
  root.innerHTML=renderPlayerHtml({
    state:'profile',name:p.name,background:p.av.bg,
    avatarHtml:avatar({name:p.name,...p.av},200),
    countryName:c.name,countryFlagHtml:flag(p.country),username:p.user,
    joined:since,friends:p.friends,clan:p.clan?{...p.clan}:null,
    isMe:!!p.me,blocked:!!blocked,friend:!!friend,
    worldRank:rk.world||'—',countryRank:rk.country||'—',
    league:lg.league.name,
    stats:[
      {icon:'🔥',value:fmt(p.streak),label:'días de racha'},
      {icon:'⚡',value:fmt(p.total),label:'EXP totales'},
      {iconHtml:badge(lg.league,lg.i,40),value:`${lg.league.name} ${lg.div}`,label:'liga actual'},
      {icon:'🥇',value:fmt(p.top3),label:'veces en el top 3'},
      {icon:'🏆',value:fmt(p.best),label:'mejor racha'},
      {icon:'📚',value:fmt(p.lessons),label:'lecciones'}
    ],
    courses:p.courses.map(course=>({
      name:course.name,badgeHtml:course.badge,level:course.lvl,
      score:fmt(course.score),percent:course.pct,into:course.into,
      need:course.need,nextLevel:course.lvl+1
    })),
    xpHtml:xpPanel({id:p.id,name:p.name,gran:V.gran,vs:p.me?null:'me'}),
    modal:V.modal,
    reportReasons:REPORT_REASONS.map(([key,label])=>({key,label})),
    reportError:''
  });
  root.onclick=async e=>{
    if(e.target.classList.contains('pm')){V.modal=null;return again()}
    const t=e.target.closest('[data-a],[data-gran],[data-back]');if(!t)return;
    if(t.dataset.back!==undefined)return cb.onBack?.();
    if(t.dataset.gran){V.gran=t.dataset.gran;return again()}
    const a=t.dataset.a,done=async()=>{await loadProfile(p.id);cb.onChange?.();again()};
    if(isGuest()&&['friend','report','block'].includes(a))return toast({icon:'👤',kicker:'NECESITAS UN PERFIL',title:'Ingresa o regístrate primero',text:'Los invitados no pueden agregar amigos, reportar ni bloquear.'});
    if(a==='friend'){const r=await addFriend(p.id);if(r.ok){track.poke('friend');toast({icon:'🤝',kicker:'AMIGOS',title:`${p.name} es tu amigo`,text:'Lo verás en tu perfil.'})}else toast({icon:'⚠️',kicker:'AMIGOS',title:'No se pudo agregar',text:r.why});done()}
    else if(a==='unfriend'){await removeFriend(p.id);done()}
    else if(a==='report'){V.modal='report';again()}
    else if(a==='block'){V.modal='block';again()}
    else if(a==='doblock'){await block(p.id);V.modal=null;toast({icon:'🚫',kicker:'BLOQUEADO',title:`Bloqueaste a ${p.name}`});done()}
    else if(a==='unblock'){await unblock(p.id);done()}
    else if(a==='cancel'){V.modal=null;again()}
    else if(a==='send'){
      const r=root.querySelector('input[name=rr]:checked');
      if(!r){root.querySelector('#rerr').textContent='Elige un motivo para continuar.';return}
      const rep=await report(p.id,r.value,root.querySelector('#rn').value);if(!rep.ok){root.querySelector('#rerr').textContent=rep.why;return}
      const alsoBlock=root.querySelector('#rb').checked;if(alsoBlock)await block(p.id);
      V.modal=null;toast({icon:'⚑',kicker:'REPORTE ENVIADO',title:'Gracias por avisarnos',text:alsoBlock?`También bloqueaste a ${p.name}.`:'Revisaremos el caso.'});done();
    }
  };
}
