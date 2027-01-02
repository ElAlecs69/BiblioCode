// La geometría de sprites y primitivas pixel-art se genera en Rust/WASM.
// Este módulo conserva únicamente el adaptador Canvas.
import {pixelDraw} from '../wasm/client-logic.js';

const paint=(canvas,commands)=>{
  for(const command of commands){
    canvas.fillStyle=command.color;
    canvas.fillRect(command.x,command.y,command.w,command.h);
  }
};
export const rnd=i=>pixelDraw({action:'random',i});
export const rect=(canvas,color,x,y,w,h)=>paint(canvas,pixelDraw({action:'rect',color,x,y,w,h}));
export function disc(canvas,color,cx,cy,r){
  paint(canvas,pixelDraw({action:'disc',color,cx,cy,r}));
}
export const bands=(canvas,width,height,colors)=>paint(canvas,pixelDraw({action:'bands',width,height,colors}));
export function sprite(canvas,rows,pal,x,y){
  paint(canvas,pixelDraw({action:'sprite',rows,palette:pal,x,y}));
}
