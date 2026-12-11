// Hannover, 1676 — atardecer barroco: plaza adoquinada, calles con carruajes, farolas, símbolos flotantes, Leibniz.
import {rnd,hex,box} from './iso.js';
import {person} from './char.js';
const C=Object.fromEntries(Object.entries({s1:'#a29cb4',s2:'#9690a8',r1:'#5b5570',r2:'#524c66',wall:'#dccaa6',trim:'#f0e4c8',dome:'#3f6aa8',iron:'#2b2636',lamp:'#ffd98a',bush:'#3f7a4a',wood:'#6b4426',paper:'#eee6cf',car:'#7a3a2a',cab:'#a86a44',horse:'#7a5a3a',wig:'#8a5a2b',coat:'#2f5fa8'}).map(([k,v])=>[k,hex(v)]));
const GLOW=[1.4,1.4,1.2],SYM=['∫','dx','dy','Σ','∞','π','f′','lim'];
export const leibniz={
  ground:[C.s1,C.s2],lane:[C.r1,C.r2],anim:false,sp:.9,amb:[1,.8,.62],
  scatter:r=>r<.05?'hall':r<.12?'lamp':r<.2?'bush':null,
  landmarks:[{at:.12,side:-1,kind:'hall'},{at:.3,side:-1,kind:'desk'},{at:.3,side:-1,kind:'leibniz',dk:3},{at:.8,side:1,kind:'hall'}],
  laneObj(g,x,y,m){box(g,x,y,5,3,C.car,m);box(g,x,y-3,4,4,C.cab,m);box(g,x-9|0,y+4,3,5,C.horse,m)},
  draw(g,k,x,y,m,t){
    if(k==='hall'){box(g,x,y,10,20,C.wall,m);box(g,x,y-20,11,2,C.trim,m);box(g,x,y-22,7,4,C.dome,m);box(g,x,y-26,4,3,C.dome,m);box(g,x,y-29,2,4,C.trim,m);
      for(let j=0;j<3;j++){g.fillStyle=Math.sin(t*2+x*.13+j)>-.3?'#ffd23f':'#8a6a2a';g.fillRect(x+2,y-6-j*5,3,3);g.fillRect(x-6,y-6-j*5,3,3)}}
    else if(k==='lamp'){box(g,x,y,2,12,C.iron,m);box(g,x,y-12,3,3,Math.sin(t*7+x)>-.6?C.lamp:C.iron,GLOW)}
    else if(k==='bush')box(g,x,y,4,4,C.bush,m);
    else if(k==='desk'){box(g,x,y,8,5,C.wood,m);box(g,x-2,y-5,3,1,C.paper,m);box(g,x+3,y-5,1,5,C.paper,m);
      g.fillStyle='#ff9a2e';g.fillRect(x+3,y-12-(Math.sin(t*12)>0?1:0),2,3)}
    else if(k==='leibniz')person(g,x,y,t,C.wig,C.coat,m);
  },
  fx(g,W,H,t,wt){g.font='9px monospace';g.textAlign='center';
    for(let i=0;i<8;i++){const p=(t*.07+i/8)%1,y=H-p*H,a=wt(y)*Math.sin(p*Math.PI)*.9;if(a<.05)continue;
      g.fillStyle=`rgba(255,243,208,${a})`;g.fillText(SYM[i],rnd(i+3)*W*.9+W*.05+Math.sin(t+i)*5,y)}}
};
