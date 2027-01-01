import {personSprite} from '../wasm/client-logic.js';
// Personaje voxel con pequeño salto al estilo Crossy Road. wig/coat: colores rgb
export function person(g,x,y,t,wig,coat,m,skin){
  const commands=personSprite({x,y,t,hair:wig,coat,skin,ambient:m});
  for(const {color,rects} of commands){
    g.fillStyle=color;
    for(const [rx,ry,rw,rh] of rects)g.fillRect(rx,ry,rw,rh);
  }
}
