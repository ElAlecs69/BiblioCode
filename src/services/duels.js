// Cliente del API de duelos 1vs1. El servidor manda el estado; aquí solo se pide y se corrige el reloj.
import {api} from './api.js';
import {isGuest} from '../features/auth/session.js';

const why=e=>e?.message||'No se pudo completar la acción.';
const wrap=async f=>{try{return {ok:1,...(await f())}}catch(e){return {ok:0,why:why(e),code:e?.code,status:e?.status}}};

export const catalog=()=>wrap(()=>api.get('/api/duels/catalog'));
export const current=()=>wrap(()=>api.get('/api/duels/current'));
export const history=()=>wrap(()=>api.get('/api/duels/history'));
export const get=id=>wrap(()=>api.get('/api/duels/'+id));
export const queueJoin=(courseId,tier)=>wrap(()=>api.post('/api/duels/queue',{courseId,tier}));
export const queueLeave=()=>wrap(()=>api.del('/api/duels/queue'));
export const challenge=(opponentId,courseId,tier)=>wrap(()=>api.post('/api/duels',{opponentId,courseId,tier}));
export const accept=id=>wrap(()=>api.post(`/api/duels/${id}/accept`));
export const decline=id=>wrap(()=>api.post(`/api/duels/${id}/decline`));
export const cancel=id=>wrap(()=>api.del('/api/duels/'+id));
export const forfeit=id=>wrap(()=>api.post(`/api/duels/${id}/forfeit`));
export const answer=(id,round,text)=>wrap(()=>api.post(`/api/duels/${id}/answer`,{round,answer:text}));
export const available=()=>!isGuest();

// Reloj del servidor: cada respuesta trae `serverNow`; con la diferencia se muestran cuentas regresivas exactas sin depender de la hora del dispositivo.
let skew=0;
export const syncClock=serverNow=>{if(Number.isFinite(serverNow))skew=serverNow-Date.now()};
export const serverTime=()=>Date.now()+skew;
