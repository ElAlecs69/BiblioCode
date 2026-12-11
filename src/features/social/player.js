// Perfil de otra persona (se abre al tocar un nombre en rankings, clanes o amigos).
import {avatar} from '../profile/profile.js';
import {badge} from '../leagues/badges.js';
import {profile,loadProfile,isFriend,addFriend,removeFriend,isBlocked,block,unblock,report,REPORT_REASONS} from '../../services/social.js';
import {countryOf,flag} from '../../data/countries.js';
import {track} from '../progress/track.js';
import {toast} from '../../ui/toast.js';
import {isGuest} from '../auth/session.js';
import {xpPanel,prefetchXp} from './xp.js';
import {esc,fmt,modal} from './ui.js';

const V={id:null,gran:'day',modal:null};
export const openPlayer=id=>{V.id=id;V.gran='day';V.modal=null};
export const viewing=()=>V.id;
const card=(ic,v,l)=>`<div class="pst"><span class="pi">${ic}</span><div><b>${v}</b><small>${l}</small></div></div>`;

const reportModal=p=>modal(`Reportar a ${p.name}`,
  `<p class="mu note">Cuéntanos qué pasó. Revisaremos el reporte; la otra persona no verá que fuiste tú.</p>
<div class="rads">${REPORT_REASONS.map(([k,t])=>`<label class="rad"><input type="radio" name="rr" value="${k}"><span>${t}</span></label>`).join('')}</div>
<label>Detalles (opcional)<textarea class="inp" id="rn" maxlength="300" rows="3" placeholder="Describe lo ocurrido…"></textarea></label>
<label class="rad"><input type="checkbox" id="rb"><span>Bloquear también a esta persona</span></label>
<p class="rerr" id="rerr" role="alert"></p>
<div class="prow"><button class="pbtn" data-a="cancel">Cancelar</button><button class="big" data-a="send">Enviar reporte</button></div>`,'Reportar jugador');
const blockModal=p=>modal(`¿Bloquear a ${p.name}?`,
  `<p class="mu note">Dejarás de ver a esta persona en rankings, búsquedas y sugerencias, y se quitará de tus amigos y de tu clan. Puedes desbloquearla cuando quieras.</p>
<div class="prow"><button class="pbtn" data-a="cancel">Cancelar</button><button class="big red" data-a="doblock">Bloquear</button></div>`,'Bloquear jugador');

export async function renderPlayer(root,cb={},fresh=true){
  const again=()=>renderPlayer(root,cb,false);
  if(fresh){root.innerHTML='<p class="aempty">Cargando…</p>';await Promise.all([loadProfile(V.id),prefetchXp(V.id,'me')])}
  const p=profile(V.id);
  if(!p){root.innerHTML='<button class="plink" data-back>← Volver</button><p class="aempty">No encontramos a este jugador.</p>';root.onclick=e=>{if(e.target.closest('[data-back]'))cb.onBack?.()};return}
  const blocked=p.blockedByMe,friend=p.following,c=countryOf(p.country);
  const since=new Date(p.createdAt).toLocaleDateString(document.documentElement.lang||'es-MX',{month:'long',year:'numeric'});
  const acts=p.me?'':`<div class="pact">${blocked?'':friend?`<button class="pbtn wide" data-a="unfriend">✓ AMIGOS</button>`:`<button class="big blue wide" data-a="friend">+ AGREGAR AMIGO</button>`}
<button class="pbtn" data-a="report">⚑ REPORTAR</button><button class="pbtn${blocked?'':' danger'}" data-a="${blocked?'unblock':'block'}">${blocked?'DESBLOQUEAR':'🚫 BLOQUEAR'}</button></div>`;
  const head=`<button class="plink back" data-back>← VOLVER</button>
<div class="pban" style="background:${p.av.bg}">${avatar({name:p.name,...p.av},200)}</div>
<div class="pid"><div class="prow2"><h1>${esc(p.name)}</h1><span class="fgbig" title="${esc(c.name)}">${flag(p.country)}</span></div><p class="mu">${esc(p.user)} · ${esc(c.name)}</p><p>Se unió en ${since}</p>
<p class="plinks2"><span>👥 ${p.friends} amigos</span>${p.clan?`<button class="clchip" data-clan="${esc(p.clan.id)}">${p.clan.emoji} ${esc(p.clan.name)}</button>`:'<span class="mu">Sin clan</span>'}</p></div>${acts}`;
  let body;
  if(blocked)body=`<div class="blk">🚫 Bloqueaste a ${esc(p.name)}. No aparece en rankings ni sugerencias.</div>`;
  else{
    const lg=p.league,rk=p.ranks;
    body=`<hr class="phr"><h2 class="ps">Estadísticas</h2>
<div class="rkline">🌎 <b>#${rk.world||'—'}</b> mundial · ${flag(p.country)} <b>#${rk.country||'—'}</b> en ${esc(c.name)} · liga ${lg.league.name}</div>
<div class="pgrid">${card('🔥',fmt(p.streak),'días de racha')}${card('⚡',fmt(p.total),'EXP totales')}
<div class="pst">${badge(lg.league,lg.i,40)}<div><b>${lg.league.name} ${lg.div}</b><small>liga actual</small></div></div>${card('🥇',fmt(p.top3),'veces en el top 3')}
${card('🏆',fmt(p.best),'mejor racha')}${card('📚',fmt(p.lessons),'lecciones')}</div>
<h2 class="ps">Programas educativos</h2>${p.courses.length?`<div class="crs-list">${p.courses.map(k=>`<div class="crow"><span class="cb">${k.badge}</span><div class="cm"><b>${esc(k.name)}</b><small>Nivel ${k.lvl} · ${fmt(k.score)} de score</small><div class="bar"><i style="width:${k.pct}%"></i></div><small>${k.into} / ${k.need} para el nivel ${k.lvl+1}</small></div><span class="lvl" title="Nivel">${k.lvl}</span></div>`).join('')}</div>`:'<p class="aempty">Aún no cursa ningún programa educativo.</p>'}
<h2 class="ps">EXP ganado</h2>${xpPanel({id:p.id,name:p.name,gran:V.gran,vs:p.me?null:'me'})}`;
  }
  root.innerHTML=head+body+(V.modal==='report'?reportModal(p):V.modal==='block'?blockModal(p):'');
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
