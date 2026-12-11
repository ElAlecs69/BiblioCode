// Cuenta real: reúne lo que manda el servidor (perfil, liga, EXP, amigos) con el progreso local, ANTES de que arranque la app.
// Tras esto, store.js lee un estado ya al día. Reglas:
//  · Progreso (st): se sincroniza entre dispositivos con control de versión (gana el que tenga más EXP si dos dispositivos chocan).
//  · Perfil, liga, amigos y bloqueados: el servidor manda y se copian a st como espejo de solo lectura.
import {api,ApiError} from './api.js';
import {getSession,storeKey} from '../features/auth/session.js';

const DEFAULT_AV={bg:'#1cb0f6',skin:'#fcd5b0',hair:'#3a2a20',shirt:'#f2c63c',style:0,glass:1,acc:0,aura:''};
const vKey=()=>'bc_sv_'+getSession()?.id;
const readLocal=()=>{try{return JSON.parse(localStorage.getItem(storeKey())||'null')}catch{return null}};
const writeLocal=o=>localStorage.setItem(storeKey(),JSON.stringify(o));
// Estos campos los decide el servidor: no se sincronizan como parte del progreso.
const MIRROR=['me','since','lg','cy','lres','fr','bl','rp','cl','myclan'];
export function syncable(st){
  const o={...st};for(const k of MIRROR)delete o[k];
  if(o.learning?.events)o.learning={...o.learning,events:o.learning.events.slice(-300)};
  return o;
}
const dayKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');

// Perfil automático la primera vez (nombre de Google, país y zona del dispositivo): se puede editar después en «Editar perfil».
async function ensureProfile(me){
  if(me.profile)return me;
  const s=getSession(),base=(s?.name||'jugador').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,12)||'jugador';
const region=[...(navigator.languages||[]),navigator.language].map(l=>String(l||'').split('-').find((x,i)=>i>0&&/^[A-Za-z]{2}$/.test(x))?.toUpperCase()).find(Boolean)||'MX';
  const local=readLocal(),av={...DEFAULT_AV,...(local?.me&&Object.fromEntries(Object.entries(local.me).filter(([k])=>k in DEFAULT_AV)))};
  for(let i=0;i<6;i++){
    const username=(base.length<3?base+'xyz':base)+(i?Math.floor(Math.random()*9000+1000):Math.floor(Math.random()*90+10));
    try{
      return await api.post('/api/profile',{username:username.slice(0,20),displayName:String(local?.me?.name||s?.name||'Jugador').slice(0,20),country:region,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',avatar:av});
    }catch(e){if(!(e instanceof ApiError&&e.code==='username_taken'))throw e}
  }
  throw new Error('No se pudo crear el perfil.');
}

export async function prepare(me0){
  let me=await ensureProfile(me0);
  const id=me.user.id;let local=readLocal();
  // 1) progreso: servidor ↔ dispositivo
  let srv={version:0,data:null};try{srv=await api.get('/api/state')}catch{}
  const lv=Number(localStorage.getItem(vKey())||0);
  if(srv.data&&(!local||(srv.version>lv&&(srv.data.xp||0)>=(local.xp||0)))){local={...srv.data};localStorage.setItem(vKey(),String(srv.version))}
  local=local||{};
  // 2) importar el progreso de invitado una sola vez (con los topes diarios del servidor)
  if(me.profile&&!me.profile.importedXp&&local.xh&&Object.keys(local.xh).length){
    const history={};for(const [d,n] of Object.entries(local.xh))if(n>0&&/^\d{4}-\d{2}-\d{2}$/.test(d))history[d]=Math.min(4000,Math.floor(n));
    try{if(Object.keys(history).length)await api.post('/api/xp/import',{history});me=await api.get('/api/me')}catch{}
  }
  // 3) espejos del servidor
  const p=me.profile,L=me.league,m={name:p.displayName,user:p.username,country:p.country,...p.avatar};
  Object.assign(local,{me:m,since:p.createdAt,xp:Math.max(local.xp||0,p.xpTotal||0),lg:L.level,cy:L.cycle.id,wk:L.cycleXp,lres:L.result||null});
  try{const [f,b]=await Promise.all([api.get('/api/friends?limit=100'),api.get('/api/blocks')]);local.fr=f.friends.map(x=>x.id);local.bl=b.blocked.map(x=>x.id)}catch{local.fr=local.fr||[];local.bl=local.bl||[]}
  writeLocal(local);
  return me;
}

// ───── a partir de aquí corre con la app abierta ─────
let timer=0,busy=false,reloading=false;
export function startSync(getSt){
  const push=async()=>{
    if(busy||reloading)return;busy=true;
    try{
      const base=Number(localStorage.getItem(vKey())||0),r=await api.put('/api/state',{baseVersion:base,data:syncable(getSt())});
      localStorage.setItem(vKey(),String(r.version));
    }catch(e){
      if(e instanceof ApiError&&e.status===409){
        const cur=e.extra?.current;
        if(cur?.data&&(cur.data.xp||0)>(getSt().xp||0)){   // otro dispositivo va más adelante: se adopta su progreso
          reloading=true;const l=readLocal()||{};writeLocal({...l,...cur.data,me:l.me,since:l.since,lg:l.lg,cy:l.cy,wk:l.wk,fr:l.fr,bl:l.bl});
          localStorage.setItem(vKey(),String(cur.version));location.reload();
        }else if(cur)localStorage.setItem(vKey(),String(cur.version));   // este dispositivo va más adelante: se reintenta con la versión nueva
      }
    }finally{busy=false}
  };
  const later=()=>{clearTimeout(timer);timer=setTimeout(push,6000)};
  window.addEventListener('bc:saved',later);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){clearTimeout(timer);push()}});
  window.addEventListener('online',later);
  later();
}
export {dayKey};
