// Utilidades de interfaz compartidas por ligas, perfiles y clanes.
import {flag} from '../../data/countries.js';
export const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const fmt=n=>Math.floor(n).toLocaleString('es-MX');
export const hue=s=>[...s].reduce((a,c)=>a+c.charCodeAt(0)*17,0)%360;
export const ava=name=>`<span class="av" style="background:hsl(${hue(name)} 55% 45%)">${esc(name[0]||'?')}</span>`;
export const fl=code=>`<i class="fg" title="${code}">${flag(code)}</i>`;
// Nombre tocable: abre el perfil de esa persona (lo maneja main.js con [data-player]).
export const who=(id,name)=>`<button class="plk" data-player="${esc(id)}">${esc(name)}</button>`;
// Ventana modal genérica (reutiliza .pm/.pmc del perfil).
export const modal=(title,body,label)=>`<div class="pm" role="dialog" aria-modal="true" aria-label="${esc(label||title)}"><div class="pmc"><h2>${esc(title)}</h2>${body}</div></div>`;
