import {st,save} from '../../core/store.js';
import {ACH,DIFFS} from '../../data/achievements.js';
import {course} from '../../data/course.js';
import {standing} from '../leagues/standing.js';
import {badge} from '../leagues/badges.js';
import {face} from '../achievements/faces.js';
import {statsFor} from '../achievements/stats.js';
import {track} from '../progress/track.js';
import {COUNTRIES,countryOf,flag} from '../../data/countries.js';
import {player,isFriend,removeFriend,addFriend,unblock,search,suggestions,myClan,myCountry,loadFriends,loadSuggestions,loadMyClanId,loadClan} from '../../services/social.js';
import {api} from '../../services/api.js';
import {toast} from '../../ui/toast.js';
import {myCourses} from '../score/score.js';
import {xpPanel,prefetchXp} from '../social/xp.js';
import {ava,fl} from '../social/ui.js';
import {isGuest} from '../auth/session.js';
import {renderGate} from '../auth/gate.js';
import {renderProfile as renderProfileHtml,renderProfilePeople,renderProfileEditor} from '../../wasm/client-logic.js';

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

// Resultados de búsqueda de amigos (se actualizan sin repintar todo el perfil para no perder el foco del cuadro).
const personView=(p,action='')=>({
  id:p.id,name:p.name,avatarHtml:ava(p.name),flagHtml:fl(p.country),wk:fmt(p.wk),action
});
const foundHtml=(q,r)=>q.trim().length<2?'':renderProfilePeople({
  items:r.map(p=>personView(p,isFriend(p.id)?'':'add')),
  emptyText:'No encontramos a nadie con ese nombre.'
});
const profileEditor=d=>renderProfileEditor({
  bg:d.bg,avatarHtml:avatar(d,130),name:d.name,user:d.user,
  countries:COUNTRIES.map(c=>({code:c.code,name:c.name,flagHtml:flag(c.code),selected:c.code===d.country})),
  options:Object.fromEntries(['bg','skin','hair','shirt','style','glass'].map(k=>[
    k,(OPT[k]||TXT[k]).map((v,i)=>({
      value:OPT[k]?v:i,
      label:TXT[k]?.[i]||'',
      selected:d[k]===(OPT[k]?v:i)
    }))
  ]))
});
export async function renderProfile(root,cb={},fresh=true){
  if(isGuest()){const e=document.getElementById('pf-ic');if(e)e.textContent='👤';return renderGate(root)}   // sin cuenta no hay perfil ni personaje
  if(fresh)await Promise.all([loadFriends(),loadSuggestions(3),loadMyClanId().then(()=>loadClan('mine')),prefetchXp('me')]);
  const m=me(),s=standing(),stats=statsFor(st),done=Object.keys(st.ach).length,top3=stats.top3,clan=myClan(),friends=st.fr.map(player).filter(Boolean),blocked=st.bl.map(player).filter(Boolean);
  const since=new Date(st.since||Date.now()).toLocaleDateString(document.documentElement.lang||'es-MX',{month:'long',year:'numeric'});
  const recent=ACH.filter(a=>st.ach[a.id]).sort((a,b)=>st.ach[b.id]-st.ach[a.id]).slice(0,3);
  const sug=suggestions(3),courses=myCourses(st.cr);
  const people=F.tab==='fr'
    ?friends.map(p=>personView(p,'unf'))
    :blocked.map(p=>personView(p,'unb'));
  const profileCountry=countryOf(myCountry());
  const profileStats=[
    {icon:'🔥',value:fmt(st.s),label:'días de racha'},
    {icon:'⚡',value:fmt(st.xp),label:'EXP totales'},
    {iconHtml:badge(s.league,s.i,40),value:`${s.league.name} ${s.div}`,label:'liga actual'},
    {icon:'🥇',value:fmt(top3),label:'veces en el top 3'},
    {icon:'🏆',value:fmt(stats.bs),label:'mejor racha'},
    {icon:'📚',value:fmt(st.c.les||0),label:'lecciones'},
    {icon:'🎖️',value:`${done} / ${ACH.length}`,label:'logros'},
    {icon:'💎',value:fmt(st.g),label:'gemas'}
  ];
  const editorHtml=F.draft?profileEditor(F.draft):'';
  root.innerHTML=renderProfileHtml({
    bg:m.bg,avatarHtml:avatar(m,200),name:m.name,countryName:profileCountry.name,
    countryFlagHtml:flag(myCountry()),user:m.user,joined:since,friendsCount:friends.length,
    clan:clan?{id:clan.id,emoji:clan.emoji,name:clan.name}:null,
    courseName:course.name,courseBadgeHtml:course.badge,stats:profileStats,
    courses:courses.map(k=>({
      name:k.name,badgeHtml:k.badge,level:k.lvl,score:fmt(k.score),
      percent:k.pct,into:k.into,need:k.need,nextLevel:k.lvl+1
    })),
    xpHtml:xpPanel({id:'me',name:'Tú',gran:F.gran}),
    recent:recent.map(a=>({
      color:DIFFS[a.d].c,faceHtml:face(a.d,44),name:a.name,
      description:a.desc,gems:DIFFS[a.d].gems
    })),
    tab:F.tab,blockedCount:blocked.length,
    people,peopleEmpty:F.tab==='fr'?'Aún no tienes amigos. ¡Busca a alguien abajo!':'No has bloqueado a nadie.',
    query:F.q,suggestions:sug.map(p=>personView(p,'add')),
    suggestionsEmpty:'No hay más sugerencias.',editorHtml
  });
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
