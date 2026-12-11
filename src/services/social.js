// Servicio social REAL: habla con el API (rankings, perfiles, amigos, clanes, bloqueos, reportes). Ya no hay jugadores simulados.
// Las pantallas se pintan de forma síncrona a partir de una caché pequeña; antes de pintar, cada pantalla llama a su `load*`.
// Los invitados no tienen perfil: para ellos todo devuelve vacío y no se hace ninguna petición.
import {st} from '../core/store.js';
import {api} from './api.js';
import {isGuest,getSession} from '../features/auth/session.js';
import {levelOf} from '../features/score/score.js';
import {courses} from '../data/course.js';
import {LEAGUES} from '../data/leagues.js';

export const CLAN_MAX=50;
export const REPORT_REASONS=[
  ['name','Nombre o usuario ofensivo'],['avatar','Imagen o avatar inapropiado'],['harass','Acoso o mensajes hostiles'],
  ['cheat','Hace trampa (EXP o score falsos)'],['spam','Spam o publicidad'],['other','Otro motivo']];

const live=()=>!isGuest();
export const myId=()=>getSession()?.id||null;
export const myCountry=()=>st.me?.country||'MX';
const why=e=>e?.message||'No se pudo completar la acción.';

// ───── caché ─────
const P=new Map();                       // id → persona conocida (para filas de clanes, amigos, rankings…)
const K={board:null,boardKey:'',xp:new Map(),profiles:new Map(),clans:[],clanMap:new Map(),mineId:null,invites:[],cand:[],sugg:[],group:null};
const remember=p=>{if(p&&p.id){const o=P.get(p.id)||{};P.set(p.id,{...o,...p,wk:p.xp??p.wk??o.wk??0,user:p.username||p.user||o.user,me:p.id===myId()||p.me})}return p};
export const player=id=>{if(id==='me')id=myId();return P.get(id)||null};
export const isFriend=id=>st.fr.includes(id);
export const isBlocked=id=>st.bl.includes(id);

// ───── mis amigos y bloqueados (ids en st.fr / st.bl; el servidor manda) ─────
export async function loadFriends(){
  if(!live())return;
  try{const [f,b]=await Promise.all([api.get('/api/friends?limit=100'),api.get('/api/blocks')]);
    f.friends.forEach(remember);b.blocked.forEach(remember);st.fr=f.friends.map(p=>p.id);st.bl=b.blocked.map(p=>p.id)}catch{}
}
export async function loadSuggestions(n=3){if(!live())return;try{K.sugg=(await api.get('/api/suggestions?n='+n)).people.map(remember)}catch{K.sugg=[]}}
export const suggestions=n=>K.sugg.filter(p=>!isFriend(p.id)&&!isBlocked(p.id)).slice(0,n);
export async function search(q){
  if(!live()||q.trim().length<2)return [];
  try{return (await api.get('/api/search?q='+encodeURIComponent(q.trim()))).people.map(remember)}catch{return []}
}
export async function addFriend(id){
  try{await api.put('/api/friends/'+id);if(!st.fr.includes(id))st.fr.push(id);return {ok:1}}catch(e){return {ok:0,why:why(e)}}
}
export async function removeFriend(id){try{await api.del('/api/friends/'+id);st.fr=st.fr.filter(x=>x!==id)}catch{}}
export async function block(id){try{await api.put('/api/blocks/'+id);if(!st.bl.includes(id))st.bl.push(id);st.fr=st.fr.filter(x=>x!==id);K.mineId=undefined}catch{}}
export async function unblock(id){try{await api.del('/api/blocks/'+id);st.bl=st.bl.filter(x=>x!==id)}catch{}}
export async function report(id,reason,note=''){try{await api.post('/api/reports',{targetId:id,reason,note:note.trim().slice(0,300)});return {ok:1}}catch(e){return {ok:0,why:why(e)}}}

// ───── perfil de otra persona ─────
export async function loadProfile(id){
  if(id==='me')id=myId();
  try{K.profiles.set(id,await api.get('/api/players/'+id))}catch{K.profiles.delete(id)}
}
export function profile(id){
  if(id==='me')id=myId();
  const v=K.profiles.get(id);if(!v)return null;
  remember({id:v.id,name:v.name,username:v.username,country:v.country,xp:v.cycleXp});
  const list=Object.entries(v.courses||{}).filter(([,s])=>s>0).map(([cid,s])=>{const c=courses.find(x=>x.id===cid);return c?{id:cid,name:c.name,badge:c.badge,...levelOf(s)}:null}).filter(Boolean);
  const i=v.league.idx;
  return {id:v.id,me:v.me,name:v.name,user:v.username,country:v.country,av:v.avatar,createdAt:v.createdAt,total:v.xpTotal,wk:v.cycleXp,streak:v.streak,best:v.best,top3:v.top3,lessons:v.lessons,
    friends:v.friends,courses:list,league:{i,league:LEAGUES[i],div:v.league.div},ranks:{world:v.ranks.world,country:v.ranks.country,capped:v.ranks.capped},clan:v.clan?{...v.clan}:null,following:v.following,blockedByMe:v.blockedByMe};
}

// ───── EXP por día / mes / año (mías o de otra persona) ─────
const WD=['D','L','Ma','Mi','J','V','S'],MS=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
export async function loadXp(id){
  if(id==='me')id=myId();
  try{K.xp.set(id,await api.get(id===myId()?'/api/xp/series':`/api/players/${id}/xp`))}catch{K.xp.delete(id)}
}
export function series(id,gran){
  if(id==='me')id=myId();
  const s=K.xp.get(id);
  if(!s){const n={day:7,month:12,year:3}[gran];return {labels:Array(n).fill(''),vals:Array(n).fill(0),range:''}}
  const g=s[gran],range={day:'Últimos 7 días',month:'Últimos 12 meses',year:'Últimos 3 años'}[gran];
  const labels=g.keys.map(k=>gran==='day'?WD[new Date(k+'T00:00:00Z').getUTCDay()]:gran==='month'?MS[+k.slice(5)-1]:k);
  return {labels,vals:g.vals,range};
}
export const periods=id=>{if(id==='me')id=myId();return K.xp.get(id)?.periods||{day:0,month:0,year:0}};

// ───── rankings reales ─────
export const LEAGUE_ROWS=()=>K.board;
export async function loadBoard({scope,country,li,metric,offset=0}){
  if(!live()){K.board={rows:[],hasMore:false,me:null};return}
  const key=[scope,country,li,metric].join('|');
  try{
    const r=await api.get(`/api/boards?scope=${scope}&li=${li}&metric=${metric==='wk'?'cycle':'total'}&limit=50&offset=${offset}${scope==='country'?'&country='+country:''}`);
    r.rows.forEach(remember);
    const prev=offset>0&&K.boardKey===key&&K.board?K.board.rows:[];
    K.board={rows:prev.concat(r.rows),hasMore:r.hasMore,me:r.me};K.boardKey=key;
  }catch{K.board={rows:[],hasMore:false,me:null,error:true};K.boardKey=key}
}
export function board(){
  const b=K.board||{rows:[],hasMore:false,me:null};
  return {rows:b.rows.map(r=>({p:{id:r.id,name:r.name,country:r.country,me:r.me},rank:r.rank,val:r.xp})),hasMore:b.hasMore,me:b.me,error:b.error};
}

// ───── mi liga (grupo de 30 personas reales) ─────
export function setLeague(v){K.group=v||null}
export const myGroup=()=>K.group?.group||null;

// ───── clanes ─────
export async function loadClans({q='',open=false}={}){
  if(!live()){K.clans=[];return}
  try{const r=await api.get(`/api/clans?limit=60&q=${encodeURIComponent(q)}${open?'&open=1':''}`);K.clans=r.clans}catch{K.clans=[]}
  await loadMyClanId();
}
export async function loadMyClanId(){if(live()){try{K.mineId=(await api.get('/api/clans/mine')).id}catch{}}else K.mineId=null}
export async function loadClan(id){
  if(id==='mine')id=K.mineId;
  if(!id)return;
  try{const c=await api.get('/api/clans/'+id);c.members.forEach(remember);K.clanMap.set(c.id,c)}catch{K.clanMap.delete(id)}
}
const view=c=>c?{...c,wk:c.xp,full:c.n>=CLAN_MAX,mine:c.id===K.mineId,leader:c.leader===myId()?'me':c.leader}:null;
export const clans=()=>K.clans.map(view);
export const myClanId=()=>K.mineId;
export function clanById(id){if(id==='mine')id=K.mineId;return view(K.clanMap.get(id)||K.clans.find(c=>c.id===id))}
export const myClan=()=>K.mineId?clanById(K.mineId):null;
export async function joinClan(id){try{await api.post(`/api/clans/${id}/join`);K.mineId=id;await loadClan(id);return {ok:1}}catch(e){return {ok:0,why:why(e)}}}
export async function leaveClan(){try{await api.post('/api/clans/leave');K.clanMap.delete(K.mineId);K.mineId=null}catch{}}
export async function createClan({name,desc,emoji,color}){
  try{const r=await api.post('/api/clans',{name,description:desc||'',emoji,color});K.mineId=r.id;await loadClan(r.id);return {ok:1}}catch(e){return {ok:0,why:why(e)}}
}
export async function loadCandidates(q=''){if(!live())return;try{K.cand=(await api.get('/api/clans/candidates?q='+encodeURIComponent(q))).people.map(remember)}catch{K.cand=[]}}
export const inviteCandidates=()=>K.cand;
export async function invite(userId){
  try{await api.post('/api/clans/invites',{userId});K.cand=K.cand.filter(p=>p.id!==userId);return {ok:1}}catch(e){return {ok:0,why:why(e)}}
}
export async function kick(userId){try{await api.del('/api/clans/members/'+userId);await loadClan(K.mineId)}catch{}}
export async function loadInvites(){if(!live())return;try{K.invites=(await api.get('/api/clans/invites')).invites}catch{K.invites=[]}}
export const myInvites=()=>K.invites;
export async function acceptInvite(id){try{const r=await api.post(`/api/clans/invites/${id}/accept`);K.mineId=r.clanId;await loadClan(r.clanId);K.invites=[];return {ok:1}}catch(e){return {ok:0,why:why(e)}}}
export async function declineInvite(id){try{await api.del('/api/clans/invites/'+id);K.invites=K.invites.filter(i=>i.id!==id)}catch{}}
export const clanOf=id=>P.get(id)?.clan||null;
