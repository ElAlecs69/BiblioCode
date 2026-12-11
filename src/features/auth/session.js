// Sesión. La autenticación REAL vive en el servidor (cookie HttpOnly firmada por el API tras verificar el token de Google).
// Aquí solo queda una copia de lectura (nombre, correo, foto) para pintar la interfaz; nunca se confía en ella para nada importante.
// El invitado («Probar sin cuenta») no hace peticiones: no tiene perfil, liga, amigos ni clan.
import {api,ApiError} from '../../services/api.js';
const SK='bc_session';
export const getSession=()=>{try{return JSON.parse(localStorage.getItem(SK))}catch{return null}};
export const setSession=s=>localStorage.setItem(SK,JSON.stringify(s));
export const clearSession=()=>localStorage.removeItem(SK);
export const storeKey=()=>{const s=getSession();return !s||s.id==='guest'?'cq2':'cq2_'+s.id};
export const isGuest=()=>{const s=getSession();return !s||s.provider==='guest'||s.id==='guest'};
export const leaveGuest=(view='register')=>{sessionStorage.setItem('bc_auth_view',view);sessionStorage.setItem('bc_from_guest','1');clearSession();location.reload()};
export async function logout(){try{await api.post('/api/auth/logout',{},{quiet401:true})}catch{}clearSession();location.reload()}
export const newNonce=async()=>(await api.post('/api/auth/nonce',{},{quiet401:true})).nonce;
export const authConfig=()=>api.get('/api/auth/config',{quiet401:true});
// Intercambia el token de Google por una sesión del servidor. El servidor valida firma, audiencia, vigencia y nonce.
export async function loginWithGoogle(credential){
  const me=await api.post('/api/auth/google',{credential},{quiet401:true});
  setSession({id:me.user.id,name:me.user.name||me.user.email,email:me.user.email,pic:me.user.picture,provider:'google'});
  return me;
}
// ¿Sigue válida la sesión del servidor? → datos de /api/me, o null si hay que volver a ingresar.
export async function verifySession(){
  try{return await api.get('/api/me',{quiet401:true})}
  catch(e){if(e instanceof ApiError&&e.status===401){clearSession();return null}throw e}
}
// Si el servidor cierra la sesión (caducó o se revocó), se vuelve a la pantalla de ingreso.
if(typeof window!=='undefined'&&typeof window.addEventListener==='function')window.addEventListener('bc:unauthorized',()=>{if(!isGuest()){clearSession();location.reload()}});
