// París, otoño de 1675. Leibniz (en la ciudad desde 1672) estudia con Huygens y fija la notación ∫ y dy/dx.
// Casas de piedra clara con tejados de pizarra, Notre-Dame, el Sena con barcazas, calles adoquinadas con carruajes, hojas de otoño.
import {rnd,hex,box,palette} from './iso.js';
import {person} from './char.js';
const C=palette({s1:'#b3a99a',s2:'#a89e90',p1:'#5f8a52',p2:'#58824c',r1:'#6a6256',r2:'#625a50',w1:'#5f8fb8',w2:'#5885ad',wall:'#dccaa6',slate:'#4a5568',brick:'#9a4a3a',lime:'#c9c0aa',dark:'#6b6558',leaf:'#d98a2b',leaf2:'#c26a1f',trunk:'#5b3a22',wood:'#6b4426',paper:'#eee6cf',car:'#7a3a2a',cab:'#a86a44',horse:'#7a5a3a',boat:'#6b4a2a',cargo:'#b09060',lw:'#8a5a2b',lc:'#2f5fa8',hw:'#5a4030',hc:'#6a2f3a'});
const SYM=['∫','dx','dy','Σ','f′','lim','∫','dy'];
export const paris={
  ground:[C.s1,C.s2],field:[C.p1,C.p2],amb:[.95,.78,.66],
  lanes:[{pal:[C.r1,C.r2],anim:false,sp:.9,obj:(g,x,y,m)=>{box(g,x,y,5,3,C.car,m);box(g,x,y-3,4,4,C.cab,m);box(g,x-9|0,y+4,3,5,C.horse,m)}},
         {pal:[C.w1,C.w2],anim:true,sp:.5,obj:(g,x,y,m)=>{box(g,x,y,6,2,C.boat,m);box(g,x,y-2,3,3,C.cargo,m)}}],
  scatter:r=>r<.07?'house':r<.15?'tree':r<.19?'barrel':null,
  landmarks:[{at:.6,side:1,kind:'observatoire',bld:1,mk:32},{at:.82,side:-1,kind:'louvre',bld:1,mk:20},{at:.15,side:-1,kind:'cathedral',bld:1,mk:44,fact:'notredame'},{at:.45,side:-1,kind:'desk'},{at:.45,side:-1,kind:'leibniz',dk:-3,talk:{n:'Gottfried Wilhelm Leibniz',c:'#ce82ff',t:['En París aprendí matemáticas avanzadas guiado por Christiaan Huygens.','En 1675 escribí por primera vez ∫ y dy/dx en mis manuscritos. Mi ∫ es una S alargada de «summa».','También construí una calculadora mecánica que podía multiplicar y dividir.']}},{at:.45,side:-1,kind:'huygens',dk:-5,talk:{n:'Christiaan Huygens',c:'#7fd1ff',t:['Fui el guía de Leibniz en París.','Inventé el reloj de péndulo y descubrí Titán, una luna de Saturno.']}},{at:.8,side:1,kind:'house'}],
  draw(g,k,x,y,m,t){
    if(k==='observatoire'){box(g,x,y,12,12,C.lime,m);box(g,x,y-12,12,2,C.dark,m);box(g,x-10,y,3,18,C.lime,m);box(g,x+10,y,3,18,C.lime,m);box(g,x-10,y-18,3,2,C.slate,m);box(g,x+10,y-18,3,2,C.slate,m);box(g,x,y-14,5,4,C.lime,m);box(g,x,y-18,5,2,C.slate,m);g.fillStyle='#3a4a5c';for(let i=0;i<4;i++)g.fillRect(x-8+i*5,y-7,2,3)}   // Observatorio de París (1667–1672)
    else if(k==='louvre'){box(g,x,y,14,8,C.lime,m);box(g,x,y-8,14,2,C.dark,m);g.fillStyle='#e8e0c8';for(let i=2;i<14;i+=3)g.fillRect(x-14+i,y-8+(i>>1)+1,1,6)}   // columnata del Louvre
    else if(k==='house'){box(g,x,y,8,14,C.wall,m);box(g,x,y-14,9,3,C.slate,m);box(g,x,y-17,6,3,C.slate,m);box(g,x+3,y-22,2,5,C.brick,m);
      for(let j=0;j<2;j++){g.fillStyle=Math.sin(t*2+x*.13+j)>-.3?'#ffd23f':'#8a6a2a';g.fillRect(x+2,y-5-j*5,3,3);g.fillRect(x-5,y-5-j*5,3,3)}}
    else if(k==='cathedral'){box(g,x,y,10,16,C.lime,m);box(g,x,y-16,10,2,C.dark,m);box(g,x+5,y-3,4,32,C.lime,m);box(g,x-5,y+3,4,32,C.lime,m);
      box(g,x+5,y-35,4,2,C.dark,m);box(g,x-5,y-29,4,2,C.dark,m);g.fillStyle='#3a3548';g.fillRect(x-6,y-14,2,6);g.fillRect(x+3,y-10,2,6);g.fillRect(x-1,y-8,2,8)}
    else if(k==='tree'){box(g,x,y,2,6,C.trunk,m);box(g,x,y-6,6,7,C.leaf,m);box(g,x,y-13,4,3,C.leaf2,m)}
    else if(k==='barrel')box(g,x,y,2,4,C.wood,m);
    else if(k==='desk'){box(g,x,y,8,5,C.wood,m);box(g,x-2,y-5,3,1,C.paper,m);box(g,x+3,y-5,1,5,C.paper,m);
      g.fillStyle='#ff9a2e';g.fillRect(x+3,y-12-(Math.sin(t*12)>0?1:0),2,3)}
    else if(k==='leibniz')person(g,x,y,t,C.lw,C.lc,m);
    else if(k==='huygens')person(g,x,y,t+1,C.hw,C.hc,m);
  },
  fx(g,W,H,t,wt){g.font='9px monospace';g.textAlign='center';
    for(let i=0;i<8;i++){const p=(t*.07+i/8)%1,y=H-p*H,a=wt(y)*Math.sin(p*Math.PI)*.9;if(a<.05)continue;
      g.fillStyle=`rgba(255,243,208,${a})`;g.fillText(SYM[i],rnd(i+3)*W*.9+W*.05+Math.sin(t+i)*5,y)}
    for(let i=0;i<12;i++){const y=((t*7+rnd(i+20)*H)%H),a=wt(y);if(a<.2)continue;g.fillStyle=i%2?'#d98a2b':'#c26a1f';g.fillRect(rnd(i+30)*W+Math.sin(t*1.5+i)*8,y,2,2)}}
};
