import {box,hex} from './iso.js';
const SKIN=hex('#f2c6a0'),SHOE=hex('#3a2a20');
// Personaje voxel con pequeño salto al estilo Crossy Road. wig/coat: colores rgb
export function person(g,x,y,t,wig,coat,m,skin=SKIN){
  const Y=y-(Math.abs(Math.sin(t*3))*2|0);
  g.fillStyle='rgba(0,0,0,.25)';g.fillRect(x-5,y-1,10,2);
  box(g,x,Y,3,5,SHOE,m);box(g,x,Y-5,4,8,coat,m);
  box(g,x,Y-13,4,8,wig,m);box(g,x,Y-13,3,5,skin,m);
  g.fillStyle='#222';g.fillRect(x-2,Y-16,1,1);g.fillRect(x+1,Y-16,1,1);
}
