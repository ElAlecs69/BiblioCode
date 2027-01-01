// Primitivas isométricas voxel (proyección 2:1). Todo se dibuja con fillRect para conservar bordes nítidos.
import {isoMixComponent,isoSmoothstep} from '../wasm/client-logic.js';
export const rnd=(a,b=0)=>{const x=Math.sin(a*127.1+b*311.7+7.3)*43758.5453;return x-Math.floor(x)};
export const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
export const mix=(a,b,t)=>a.map((v,i)=>isoMixComponent(v,b[i],t));
export const sm=isoSmoothstep;
const css=(c,k,m)=>`rgb(${c[0]*k*m[0]|0},${c[1]*k*m[1]|0},${c[2]*k*m[2]|0})`;
// (x,y)=centro de la base · a=semiancho (par) · h=alto · c=color rgb · m=luz ambiente [r,g,b]
export function box(g,x,y,a,h,c,m){
  const q=a>>1;
  if(h>0){
    g.fillStyle=css(c,.8,m);for(let i=0;i<a;i++)g.fillRect(x-a+i,y-h+(i>>1),1,h);
    g.fillStyle=css(c,.62,m);for(let i=0;i<a;i++)g.fillRect(x+i,y-h+q-((i+1)>>1),1,h);
  }
  g.fillStyle=css(c,1,m);
  for(let d=-q;d<=q;d++){const w=a-2*Math.abs(d);g.fillRect(x-w,y-h+d,2*w,1)}
}
export const palette=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,hex(v)]));
