// Pantalla de bloqueo para quien eligió «Probar sin cuenta» (o lo dejó para después): sin sesión no hay perfil ni personaje.
// Los botones llevan a registro o ingreso; el progreso del invitado se conserva al crear la cuenta (ver landing.js).
import {bullSvg} from '../../ui/mascot.js';
import {leaveGuest} from './session.js';
import {renderGate as renderGateHtml} from '../../wasm/client-logic.js';
export const gateHtml=(title,text)=>renderGateHtml({title,text,bullHtml:bullSvg('talk',150,137)});
export const bindGate=e=>{const b=e.target.closest('[data-gate]');if(!b)return false;leaveGuest(b.dataset.gate);return true};
export function renderGate(root,title='Crea tu perfil para tener un personaje',text='Estás probando BiblioCode sin cuenta. Para crear tu personaje, tener un perfil, amigos y aparecer en los rankings, regístrate o ingresa. Tu progreso actual se conserva.'){
  root.innerHTML=gateHtml(title,text);root.onclick=bindGate;
}
