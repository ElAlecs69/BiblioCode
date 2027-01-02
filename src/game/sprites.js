// Los sprites se componen en Rust/WASM; este módulo solo emite las primitivas al Canvas del navegador.
import {gameSpriteDraw,spriteEnemyBox,spriteShadeChannel} from '../wasm/client-logic.js';

const hx=hex=>[1,3,5].map(index=>parseInt(hex.slice(index,index+2),16));
export const shade=(color,factor)=>{
  const channels=hx(color).map(value=>spriteShadeChannel(value,factor));
  return `rgb(${channels})`;
};

function paint(g,commands) {
  const previousAlpha=g.globalAlpha;
  for(const command of commands){
    g.globalAlpha=previousAlpha*(command.alpha??1);
    if(command.op==='gradient'){
      const gradient=g.createRadialGradient(
        command.cx,command.cy,command.r0,
        command.cx,command.cy,command.r1
      );
      gradient.addColorStop(0,command.first);
      gradient.addColorStop(1,command.last);
      g.fillStyle=gradient;
    }else{
      g.fillStyle=command.color;
    }
    g.fillRect(command.x,command.y,command.w,command.h);
  }
  g.globalAlpha=previousAlpha;
}

const draw=(g,input)=>paint(g,gameSpriteDraw(input));
export const shadow=(g,X,Y,w=10)=>draw(g,{action:'shadow',x:X,y:Y,width:w});

// p = progreso del golpe 0..1.
export function weapon(R,W,melee,p=0) {
  const commands=gameSpriteDraw({action:'weapon',weapon:W,melee,progress:p});
  commands.forEach(command=>R(command.x,command.y,command.w,command.h,command.color));
}

export function drawHero(g,X,Y,avatar,options={}) {
  draw(g,{action:'hero',x:X,y:Y,avatar,options});
}

export function drawEnemy(g,X,Y,kind,options={}) {
  draw(g,{action:'enemy',x:X,y:Y,kind,palette:options.pal,options});
}

export const enemyBox=spriteEnemyBox;
export const bang=(g,x,y,t)=>draw(g,{action:'bang',x,y,t});
export function drawTrophy(g,X,Y,t,glow=1) {
  draw(g,{action:'trophy',x:X,y:Y,t,glow});
}
export function drawShot(g,x,y,color,t,spin=true) {
  draw(g,{action:'shot',x,y,color,t,spin});
}
