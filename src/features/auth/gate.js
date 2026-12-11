// Pantalla de bloqueo para quien eligió «Probar sin cuenta» (o lo dejó para después): sin sesión no hay perfil ni personaje.
// Los botones llevan a registro o ingreso; el progreso del invitado se conserva al crear la cuenta (ver landing.js).
import {bullSvg} from '../../ui/mascot.js';
import {leaveGuest} from './session.js';
export const gateHtml=(title,text)=>`<div class="gate"><div class="gbull">${bullSvg('talk',150,137)}</div><h2>${title}</h2><p class="mu">${text}</p>
<button class="big blue" data-gate="register">CREAR MI PERFIL</button><button class="pbtn" data-gate="login">YA TENGO UNA CUENTA</button></div>`;
export const bindGate=e=>{const b=e.target.closest('[data-gate]');if(!b)return false;leaveGuest(b.dataset.gate);return true};
export function renderGate(root,title='Crea tu perfil para tener un personaje',text='Estás probando BiblioCode sin cuenta. Para crear tu personaje, tener un perfil, amigos y aparecer en los rankings, regístrate o ingresa. Tu progreso actual se conserva.'){
  root.innerHTML=gateHtml(title,text);root.onclick=bindGate;
}
