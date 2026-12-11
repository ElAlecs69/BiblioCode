import {st,save} from '../../core/store.js';
import {ACH,DIFFS} from '../../data/achievements.js';
import {course} from '../../data/course.js';
import {standing} from '../leagues/standing.js';
import {badge} from '../leagues/badges.js';
import {face} from '../achievements/faces.js';
import {STATS} from '../achievements/stats.js';
import {track} from '../progress/track.js';
import {COUNTRIES,countryOf,flag} from '../../data/countries.js';
import {player,isFriend,removeFriend,addFriend,unblock,search,suggestions,myClan,myCountry,loadFriends,loadSuggestions,loadMyClanId,loadClan} from '../../services/social.js';
import {api} from '../../services/api.js';
import {toast} from '../../ui/toast.js';
import {myCourses} from '../score/score.js';
import {xpPanel,prefetchXp} from '../social/xp.js';
import {ava,fl,who} from '../social/ui.js';
import {isGuest} from '../auth/session.js';
import {renderGate} from '../auth/gate.js';

export const DEF={name:'Jugador',user:'jugador',country:'MX',bg:'#1cb0f6',skin:'#fcd5b0',hair:'#3a2a20',style:0,glass:1,shirt:'#f2c63c',acc:0,aura:''};
export const OPT={bg:['#1cb0f6','#58cc02','#ce82ff','#ff9600','#ff4b4b','#2b70c9'],skin:['#fcd5b0','#f0b98a','#c68642','#8d5524'],
  hair:['#3a2a20','#12100e','#b5651d','#e8c872','#d6d6d6'],shirt:['#f2c63c','#58cc02','#ff4b4b','#ce82ff','#1cb0f6','#e5e5e5']};
const TXT={style:['Rizado','Corto','Largo'],glass:['Sin lentes','De sol','Redondos']};
const F={tab:'fr',draft:null,gran:'day',q:''};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=n=>Math.floor(n).toLocaleString('es-MX');
export const me=()=>({...DEF,...st.me});
// Atuendos y auras de la tienda: se avisa al servidor para que las demás personas vean el avatar actual.
let avT=0;
export const pushAvatar=()=>{clearTimeout(avT);avT=setTimeout(()=>{const m=me();api.patch('/api/profile',{avatar:{bg:m.bg,skin:m.skin,hair:m.hair,shirt:m.shirt,style:m.style,glass:m.glass,acc:m.acc||0,aura:m.aura||''}}).catch(()=>{})},800)};

// Avatar generado por código (SVG), mismo estilo plano que las insignias.
let uid=0;
const ACC=[0,`<path d="M40 30L44 14L52 24L60 10L68 24L76 14L80 30Z" fill="#ffc800" stroke="#a8740f" stroke-width="2" stroke-linejoin="round"/>`,`<path d="M36 42Q38 18 60 18Q82 18 84 42Z" fill="#ff4b4b"/><path d="M34 42H102" stroke="#c93030" stroke-width="6" stroke-linecap="round"/>`,`<path d="M33 46Q33 14 60 14Q87 14 87 46Z" fill="#c9ced6" stroke="#555c66" stroke-width="3"/><rect x="56" y="14" width="8" height="30" fill="#8a929e"/>`,`<path d="M36 38L33 12L52 26ZM84 38L87 12L68 26Z" fill="#ff9ae8" stroke="#10222b" stroke-width="2" stroke-linejoin="round"/>`,`<ellipse cx="60" cy="12" rx="22" ry="6" fill="none" stroke="#ffe27a" stroke-width="4"/>`,`<rect x="35" y="36" width="50" height="8" rx="3" fill="#1cb0f6"/><path d="M85 40l13 7M85 40l12-8" stroke="#1cb0f6" stroke-width="4" stroke-linecap="round"/>`];
export function avatar(m,size=120){
  const id='au'+(uid++),aura=m.aura?`<defs><radialGradient id="${id}"><stop offset=".4" stop-color="${m.aura}" stop-opacity=".85"/><stop offset="1" stop-color="${m.aura}" stop-opacity="0"/></radialGradient></defs><circle cx="60" cy="62" r="60" fill="url(#${id})"/>`:'';
  const h=m.hair,back=[`<g fill="${h}"><circle cx="36" cy="42" r="16"/><circle cx="60" cy="28" r="20"/><circle cx="84" cy="42" r="16"/><circle cx="44" cy="30" r="14"/><circle cx="76" cy="30" r="14"/></g>`,'',`<rect x="31" y="24" width="58" height="72" rx="26" fill="${h}"/>`][m.style];
  const front=m.style===0?`<path d="M36 48Q36 24 60 24Q84 24 84 48Q72 36 60 38Q48 36 36 48Z" fill="${h}"/>`:`<path d="M35 50Q34 24 60 24Q86 24 85 50Q70 38 35 50Z" fill="${h}"/>`;
  const gl=[`<circle cx="50" cy="56" r="2.6" fill="#10222b"/><circle cx="70" cy="56" r="2.6" fill="#10222b"/>`,
    `<rect x="37" y="49" width="21" height="13" rx="5" fill="#10222b"/><rect x="62" y="49" width="21" height="13" rx="5" fill="#10222b"/><path d="M58 53h4" stroke="#10222b" stroke-width="2.5"/>`,
    `<g fill="none" stroke="#10222b" stroke-width="2.4"><circle cx="49" cy="56" r="8"/><circle cx="71" cy="56" r="8"/><path d="M57 56h6"/></g><circle cx="49" cy="56" r="2.4" fill="#10222b"/><circle cx="71" cy="56" r="2.4" fill="#10222b"/>`][m.glass];
  return `<svg viewBox="0 0 120 120" width="${size}" height="${size}" role="img" aria-label="Avatar de ${esc(m.name)}">${aura}${back}<rect x="51" y="76" width="18" height="16" fill="${m.skin}"/><path d="M18 120Q20 88 60 84Q100 88 102 120Z" fill="${m.shirt}"/><ellipse cx="60" cy="56" rx="24" ry="28" fill="${m.skin}"/>${front}${gl}${ACC[m.acc|0]}<path d="M53 71Q60 77 67 71" fill="none" stroke="#10222b" stroke-width="2.6" stroke-linecap="round"/></svg>`;
}
export const navAvatar=()=>{const e=document.getElementById('pf-ic');if(e)e.innerHTML=avatar(me(),26)};

const card=(ic,v,l)=>`<div class="pst"><span class="pi">${ic}</span><div><b>${v}</b><small>${l}</small></div></div>`;
// Fila de persona (amigo, bloqueado, sugerencia o resultado de búsqueda): el nombre abre su perfil.
const prow=(p,btn)=>`<div class="pf">${ava(p.name)}<div class="pn"><b>${who(p.id,p.name)} ${fl(p.country)}</b><small>⚡ ${fmt(p.wk)} esta semana</small></div>${btn}</div>`;
function editor(d){
  const sw=(k)=>OPT[k].map(c=>`<button class="sw${d[k]===c?' sel':''}" data-o="${k}" data-v="${c}" style="background:${c}" aria-label="${k} ${c}"></button>`).join('');
  const tx=(k)=>TXT[k].map((t,i)=>`<button class="cat${d[k]===i?' sel':''}" data-o="${k}" data-v="${i}">${t}</button>`).join('');
  return `<div class="pm" role="dialog" aria-modal="true" aria-label="Editar perfil"><div class="pmc"><h2>Editar perfil</h2><div class="pprev" style="background:${d.bg}">${avatar(d,130)}</div>
<label>Nombre<input class="inp" id="pn" maxlength="20" value="${esc(d.name)}"></label><label>Usuario<input class="inp" id="pu" maxlength="20" value="${esc(d.user)}"></label>
<label>País (para el ranking nacional)<select class="inp" id="pc">${COUNTRIES.map(c=>`<option value="${c.code}"${c.code===d.country?' selected':''}>${flag(c.code)} ${c.name}</option>`).join('')}</select></label>
<div class="pg"><span>Fondo</span>${sw('bg')}</div><div class="pg"><span>Piel</span>${sw('skin')}</div><div class="pg"><span>Pelo</span>${sw('hair')}</div><div class="pg"><span>Peinado</span>${tx('style')}</div>
<div class="pg"><span>Lentes</span>${tx('glass')}</div><div class="pg"><span>Camiseta</span>${sw('shirt')}</div>
<div class="prow"><button class="pbtn" data-act="cancel">Cancelar</button><button class="big" data-act="save">Guardar</button></div></div></div>`;
}
// Resultados de búsqueda de amigos (se actualizan sin repintar todo el perfil para no perder el foco del cuadro).
const foundHtml=(q,r)=>q.trim().length<2?'':r.length?r.map(p=>prow(p,isFriend(p.id)?'<span class="mu">✓ Amigos</span>':`<button class="pbtn sm" data-add="${p.id}">Agregar amigo</button>`)).join(''):'<p class="aempty">No encontramos a nadie con ese nombre.</p>';
export async function renderProfile(root,cb={},fresh=true){
  if(isGuest()){const e=document.getElementById('pf-ic');if(e)e.textContent='👤';return renderGate(root)}   // sin cuenta no hay perfil ni personaje
  if(fresh)await Promise.all([loadFriends(),loadSuggestions(3),loadMyClanId().then(()=>loadClan('mine')),prefetchXp('me')]);
  const m=me(),s=standing(),done=Object.keys(st.ach).length,top3=STATS.top3(st),clan=myClan(),friends=st.fr.map(player).filter(Boolean),blocked=st.bl.map(player).filter(Boolean);
  const since=new Date(st.since||Date.now()).toLocaleDateString(document.documentElement.lang||'es-MX',{month:'long',year:'numeric'});
  const recent=ACH.filter(a=>st.ach[a.id]).sort((a,b)=>st.ach[b.id]-st.ach[a.id]).slice(0,3);
  const sug=suggestions(3),courses=myCourses(st.cr);
  const list=F.tab==='fr'?(friends.length?friends.map(p=>prow(p,`<button class="pbtn sm" data-unf="${p.id}">Quitar</button>`)).join(''):'<p class="aempty">Aún no tienes amigos. ¡Busca a alguien abajo!</p>')
    :(blocked.length?blocked.map(p=>prow(p,`<button class="pbtn sm" data-unb="${p.id}">Desbloquear</button>`)).join(''):'<p class="aempty">No has bloqueado a nadie.</p>');
  root.innerHTML=`<div class="pban" style="background:${m.bg}">${avatar(m,200)}<button class="pedit" data-act="edit" aria-label="Editar perfil">✏️</button></div>
<div class="pid"><div class="prow2"><h1>${esc(m.name)}</h1><span class="fgbig" title="${esc(countryOf(myCountry()).name)}">${flag(myCountry())}</span></div><p class="mu">${esc(m.user)}</p><p>Se unió en ${since}</p>
<div class="prow2"><span class="plinks"><button data-tab="fr">${friends.length} amigos</button>${clan?`<button class="clchip" data-clan="${esc(clan.id)}">${clan.emoji} ${esc(clan.name)}</button>`:'<button data-view="clans">Sin clan · unirme</button>'}</span><span class="pcourse" title="${course.name}">${course.badge}<small>${course.name}</small></span></div></div>
<hr class="phr"><h2 class="ps">Estadísticas</h2>
<div class="pgrid">${card('🔥',fmt(st.s),'días de racha')}${card('⚡',fmt(st.xp),'EXP totales')}
<div class="pst">${badge(s.league,s.i,40)}<div><b>${s.league.name} ${s.div}</b><small>liga actual</small></div></div>${card('🥇',fmt(top3),'veces en el top 3')}
${card('🏆',fmt(STATS.bs(st)),'mejor racha')}${card('📚',fmt(st.c.les||0),'lecciones')}${card('🎖️',done+' / '+ACH.length,'logros')}${card('💎',fmt(st.g),'gemas')}</div>
<h2 class="ps">Programas educativos</h2><div class="crs-list">${courses.map(k=>`<div class="crow"><span class="cb">${k.badge}</span><div class="cm"><b>${esc(k.name)}</b><small>Nivel ${k.lvl} · ${fmt(k.score)} de score</small><div class="bar"><i style="width:${k.pct}%"></i></div><small>${k.into} / ${k.need} para el nivel ${k.lvl+1}</small></div><span class="lvl" title="Nivel">${k.lvl}</span></div>`).join('')}</div>
<p class="mu note">Cada lección da 10 de score. El nivel 2 cuesta 50; el 3, 60; el 4, 70… (+10 por nivel).</p>
<h2 class="ps">EXP ganado</h2>${xpPanel({id:'me',name:'Tú',gran:F.gran})}
<div class="phd"><h2 class="ps">Logros recientes</h2><button class="plink" data-view="achievements">VER TODOS</button></div>
<div class="alist">${recent.length?recent.map(a=>`<article class="ach on" style="--dc:${DIFFS[a.d].c}"><div class="fc">${face(a.d,44)}</div><div class="am"><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p></div><div class="ar"><b>✓ 💎 ${DIFFS[a.d].gems}</b></div></article>`).join(''):'<p class="aempty">Aún no tienes logros. ¡Completa una lección!</p>'}</div>
<div class="ptabs" id="ptabs"><button class="${F.tab==='fr'?'sel':''}" data-tab="fr">AMIGOS · ${friends.length}</button><button class="${F.tab==='bl'?'sel':''}" data-tab="bl">BLOQUEADOS · ${blocked.length}</button></div>
<div class="plist">${list}</div>
<h2 class="ps">Agregar amigos</h2><input class="inp wide" id="fq" placeholder="Busca por nombre o usuario…" value="${esc(F.q)}" autocomplete="off" aria-label="Buscar amigos">
<div class="plist solo" id="fres"></div>
<h2 class="ps">Sugerencias de amigos</h2><div class="plist solo">${sug.map(p=>prow(p,`<button class="pbtn sm" data-add="${p.id}">Agregar amigo</button>`)).join('')||'<p class="aempty">No hay más sugerencias.</p>'}</div>${F.draft?editor(F.draft):''}`;
  navAvatar();
  const grab=()=>{const n=root.querySelector('#pn'),u=root.querySelector('#pu'),c=root.querySelector('#pc');if(n)F.draft.name=n.value;if(u)F.draft.user=u.value;if(c)F.draft.country=c.value};
  const q=root.querySelector('#fq');let deb=0;
  if(q)q.oninput=e=>{F.q=e.target.value;clearTimeout(deb);deb=setTimeout(async()=>{const r=F.q.trim().length<2?[]:await search(F.q);const box=root.querySelector('#fres');if(box)box.innerHTML=foundHtml(F.q,r)},300)};
  const again=()=>{cb.onChange?cb.onChange():renderProfile(root,cb,false)};
  root.onclick=async e=>{
    const t=e.target.closest('[data-tab],[data-gran],[data-add],[data-unf],[data-unb],[data-act],[data-o]');if(!t)return;
    const d=t.dataset;
    if(d.tab){F.tab=d.tab;renderProfile(root,cb,false);root.querySelector('#ptabs').scrollIntoView({block:'center'})}
    else if(d.gran){F.gran=d.gran;renderProfile(root,cb,false)}
    else if(d.add){const r=await addFriend(d.add);if(r.ok)track.poke('friend');await loadFriends();again()}
    else if(d.unf){await removeFriend(d.unf);again()}
    else if(d.unb){await unblock(d.unb);again()}
    else if(d.act==='edit'){F.draft={...m};renderProfile(root,cb,false)}
    else if(d.act==='cancel'){F.draft=null;renderProfile(root,cb,false)}
    else if(d.act==='save'){grab();const x=F.draft;x.name=x.name.trim().slice(0,20)||DEF.name;x.user=(x.user.toLowerCase().replace(/[^a-z0-9_]/g,'')||DEF.user).slice(0,20);
      try{
        const body={displayName:x.name,country:x.country,avatar:{bg:x.bg,skin:x.skin,hair:x.hair,shirt:x.shirt,style:x.style,glass:x.glass,acc:x.acc||0,aura:x.aura||''}};
        if(x.user!==m.user)body.username=x.user;
        const r=await api.patch('/api/profile',body);
        const pr=r.profile;st.me={...x,name:pr.displayName,user:pr.username,country:pr.country};F.draft=null;save();track.poke('profile');again();
      }catch(err){toast({icon:'⚠️',kicker:'PERFIL',title:'No se pudo guardar',text:err.message})}}
    else if(d.o){grab();F.draft[d.o]=/^\d+$/.test(d.v)?+d.v:d.v;renderProfile(root,cb,false)}
  };
}
