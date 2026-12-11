// Cliente del API de chat de clan, guerra de clanes y colíderes. (Los clanes básicos viven en social.js.)
import {api,ApiError} from './api.js';
import {isGuest,getSession} from '../features/auth/session.js';

const live=()=>!isGuest();
const why=e=>e?.message||'No se pudo completar la acción.';
const wrap=async f=>{try{return {ok:1,...(await f())}}catch(e){return {ok:0,why:why(e),code:e?.code,retry:e?.extra?.retryAfterSec}}};

// ───── colíderes ─────
export const setRole=(userId,role)=>wrap(async()=>{await api.put(`/api/clans/members/${userId}/role`,{role});return {}});

// ───── chat ─────
export const chatList=(clanId,{after,before}={})=>wrap(()=>api.get(`/api/clans/${clanId}/messages?${after!=null?'after='+after:before!=null?'before='+before:'limit=40'}`));
export const chatSend=(clanId,text)=>wrap(()=>api.post(`/api/clans/${clanId}/messages`,{text}));
export const chatDelete=(clanId,id)=>wrap(async()=>{await api.del(`/api/clans/${clanId}/messages/${id}`);return {}});

// ───── guerra ─────
export const warState=()=>wrap(()=>api.get('/api/clans/war'));
export const warSearch=size=>wrap(()=>api.post('/api/clans/war/search',{size}));
export const warCancel=()=>wrap(()=>api.del('/api/clans/war/search'));
export const warHistory=clanId=>wrap(()=>api.get(`/api/clans/${clanId}/wars`));

// Aviso de «terminé una lección». Si no hay red se guarda y se reintenta (el servidor deduplica por sesión, así que reenviar es seguro).
const qKey=()=>'bc_warq_'+getSession()?.id;
const qLoad=()=>{try{return JSON.parse(localStorage.getItem(qKey()))||[]}catch{return []}};
const qSave=a=>{try{localStorage.setItem(qKey(),JSON.stringify(a.slice(-20)))}catch{}};
let flushing=false;
export async function flushWarLessons(){
  if(!live()||flushing)return;flushing=true;
  try{
    for(const item of qLoad()){
      try{await api.post('/api/clans/war/lesson',item,{keepalive:true,quiet401:true});qSave(qLoad().filter(x=>x.sessionId!==item.sessionId))}
      catch(e){if(e instanceof ApiError&&e.status>=400&&e.status<500&&e.status!==429)qSave(qLoad().filter(x=>x.sessionId!==item.sessionId));else break}
    }
  }finally{flushing=false}
}
export function reportWarLesson(sessionId,lessonId){
  if(!live()||!sessionId)return;
  const sid=String(sessionId).replace(/[^A-Za-z0-9_.:-]/g,'').slice(0,80);if(sid.length<8)return;
  qSave([...qLoad().filter(x=>x.sessionId!==sid),{sessionId:sid,lessonId:String(lessonId).slice(0,120)}]);
  flushWarLessons();
}
export function startWarSync(){window.addEventListener('online',flushWarLessons);setInterval(flushWarLessons,120000);flushWarLessons()}
