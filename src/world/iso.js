// Geometría y transformación de color isométricas en Rust/WASM; Canvas permanece como adaptador del navegador.
import {isoMixComponent,isoSmoothstep,isoHelpers} from '../wasm/client-logic.js';

export const rnd=(a,b=0)=>isoHelpers({operation:'random',a,b});
export const hex=color=>isoHelpers({operation:'hex',value:color});
export const mix=(a,b,t)=>a.map((value,index)=>isoMixComponent(value,b[index],t));
export const sm=isoSmoothstep;
const css=(c,k,m)=>`rgb(${c[0]*k*m[0]|0},${c[1]*k*m[1]|0},${c[2]*k*m[2]|0})`;

export function box(g,x,y,a,h,c,m){
  const half=a>>1;
  if(h>0){
    g.fillStyle=css(c,.8,m);
    for(let i=0;i<a;i++)g.fillRect(x-a+i,y-h+(i>>1),1,h);
    g.fillStyle=css(c,.62,m);
    for(let i=0;i<a;i++)g.fillRect(x+i,y-h+half-((i+1)>>1),1,h);
  }
  g.fillStyle=css(c,1,m);
  for(let d=-half;d<=half;d++){
    const width=a-2*Math.abs(d);
    g.fillRect(x-width,y-h+d,2*width,1);
  }
}

export const palette=o=>isoHelpers({operation:'palette',value:o});
