// Insignias SVG de liga: geometría, emblemas, alas, auras y gradientes se generan en Rust/WASM.
import {renderLeagueBadge} from '../../wasm/client-logic.js';

let uid=0;
export function badge(league,index,size=100) {
  return renderLeagueBadge({
    league,index,size,id:'bd'+(uid++)
  });
}
