let cur;export const currentUnit=()=>cur;
import {$} from '../../core/dom.js';
const ARROW='<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 8H2M7 3L2 8l5 5"/></svg>';
export function renderBanner(unit){
  cur=unit;
  const m=$('banner');m.style.setProperty('--unit',unit.color);m.style.setProperty('--unit-d',unit.dark);
  $('banner').innerHTML=`<div><button class="back" aria-label="Volver">${ARROW}<span>${unit.etapa?`ETAPA ${unit.etapa}, `:''}UNIDAD ${unit.n}, SECCIÓN ${unit.section}</span></button><h2>${unit.title}</h2></div><button class="guide" data-guide="${unit.id}">📓 GUÍA</button>`;
}
