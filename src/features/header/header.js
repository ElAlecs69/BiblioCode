let cur;export const currentUnit=()=>cur;
import {$} from '../../core/dom.js';
import {renderBanner as renderBannerHtml} from '../../wasm/client-logic.js';
export function renderBanner(unit){
  cur=unit;
  const m=$('banner');m.style.setProperty('--unit',unit.color);m.style.setProperty('--unit-d',unit.dark);
  $('banner').innerHTML=renderBannerHtml(unit);
}
