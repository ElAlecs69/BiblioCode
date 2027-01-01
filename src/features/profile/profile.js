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
import {filterAchievements,normalizeProfileSave,profileAvatar,profileAvatarPayload,profileDefaults,profileStatistics,renderProfile as renderProfileHtml,renderProfilePeople,renderProfileEditor} from '../../wasm/client-logic.js';

export const DEF=profileDefaults();
const F={tab:'fr',draft:null,gran:'day',q:''};
const achievementCatalog=ACH.map(({id,cat,d,secret,name,desc,key,n})=>({id,cat,d,secret,name,desc,key,n}));
const fmt=n=>Math.floor(n).toLocaleString('es-MX');
export const me=()=>profileDefaults(st.me);
// Atuendos y auras de la tienda: se avisa al servidor para que las demás personas vean el avatar actual.
let avT=0;
export const pushAvatar=()=>{clearTimeout(avT);avT=setTimeout(()=>{api.patch('/api/profile',{avatar:profileAvatarPayload(me())}).catch(()=>{})},800)};

// Avatar generado por código (SVG), mismo estilo plano que las insignias.
let uid=0;
export function avatar(m,size=120){
  return profileAvatar({...m,id:`au${uid++}`,size});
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
  bg:d.bg,skin:d.skin,hair:d.hair,shirt:d.shirt,style:d.style,glass:d.glass,
  avatarHtml:avatar(d,130),name:d.name,user:d.user,
  countries:COUNTRIES.map(c=>({code:c.code,name:c.name,flagHtml:flag(c.code),selected:c.code===d.country}))
});
export async function renderProfile(root,cb={},fresh=true){
  if(isGuest()){const e=document.getElementById('pf-ic');if(e)e.textContent='👤';return renderGate(root)}   // sin cuenta no hay perfil ni personaje
  if(fresh)await Promise.all([loadFriends(),loadSuggestions(3),loadMyClanId().then(()=>loadClan('mine')),prefetchXp('me')]);
  const m=me(),s=standing(),stats=statsFor(st),clan=myClan(),friends=st.fr.map(player).filter(Boolean),blocked=st.bl.map(player).filter(Boolean);
  const since=new Date(st.since||Date.now()).toLocaleDateString(document.documentElement.lang||'es-MX',{month:'long',year:'numeric'});
  const recent=filterAchievements({
    catalog:achievementCatalog,
    unlocked:st.ach,stats,filters:{cat:'all',diff:-1,status:'on',sort:'recent',q:''}
  }).slice(0,3);
  const sug=suggestions(3),courses=myCourses(st.cr);
  const people=F.tab==='fr'
    ?friends.map(p=>personView(p,'unf'))
    :blocked.map(p=>personView(p,'unb'));
  const profileCountry=countryOf(myCountry());
  const profileStats=profileStatistics({
    state:st,leagueName:s.league.name,leagueDivision:s.div,
    leagueBadgeHtml:badge(s.league,s.i,40),achievementTotal:ACH.length
  });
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
    else if(d.act==='save'){grab();const {profile:x,body}=normalizeProfileSave({draft:F.draft,currentUsername:m.user});
      try{
        const r=await api.patch('/api/profile',body);
        const pr=r.profile;st.me={...x,name:pr.displayName,user:pr.username,country:pr.country};F.draft=null;save();track.poke('profile');again();
      }catch(err){toast({icon:'⚠️',kicker:'PERFIL',title:'No se pudo guardar',text:err.message})}}
    else if(d.o){grab();F.draft[d.o]=/^\d+$/.test(d.v)?+d.v:d.v;renderProfile(root,cb,false)}
  };
}
