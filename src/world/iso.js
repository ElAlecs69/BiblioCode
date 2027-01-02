// Geometría y transformación de color isométricas en Rust/WASM; Canvas permanece como adaptador del navegador.
import {isoMixComponent,isoSmoothstep,isoHelpers} from '../wasm/client-logic.js';

export const rnd=(a,b=0)=>isoHelpers({operation:'random',a,b});
export const hex=color=>isoHelpers({operation:'hex',value:color});
export const mix=(a,b,t)=>a.map((value,index)=>isoMixComponent(value,b[index],t));
export const sm=isoSmoothstep;
export function box(g,x,y,a,h,c,m){
  const commands=isoHelpers({operation:'box',x,y,a,h,color:c,ambient:m});
  for(const command of commands){
    g.fillStyle=command.color;
    g.fillRect(command.x,command.y,command.w,command.h);
  }
}

export const palette=o=>isoHelpers({operation:'palette',value:o});
