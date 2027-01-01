// El generador de cielos y geometría del terreno corre en Rust/WASM.
// Texto y localización permanecen en el adaptador del navegador.
import {box} from '../../world/iso.js';
import {localizedText} from '../../i18n/i18n.js';
import {introDraw} from '../../wasm/client-logic.js';

export const M=[1,1,1],W=160,H=90;
export const sky=(g,a,b)=>{
  introDraw({action:'sky',a,b}).forEach((color,y)=>{
    g.fillStyle=color;
    g.fillRect(0,y,W,1);
  });
};
export const land=(g,y0,p=[[134,166,76],[124,156,68]])=>{
  introDraw({action:'land',y0,p}).forEach(tile=>{
    box(g,tile.x,tile.y,tile.width,tile.height,tile.color,M);
  });
};
export const txt=(g,s,x,y,c='#fff',f=8,al='center')=>{
  (g.L||(g.L=[])).push([localizedText(s),x,y,c,f,al]);
};
