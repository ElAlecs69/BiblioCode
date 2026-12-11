// Woolsthorpe Manor, Lincolnshire (Inglaterra), 1666. La peste cierra Cambridge y Newton vuelve a la granja familiar:
// casa de piedra caliza, huerto de manzanos, campos de trigo, muros de piedra, ovejas, camino rural. Día de verano.
import {rnd,hex,box,palette} from './iso.js';
import {person} from './char.js';
const C=palette({g1:'#6fb552',g2:'#66ab4c',wheat1:'#d9b84a',wheat2:'#cfae42',track1:'#c4a574',track2:'#b99a6b',w1:'#5aaee8',w2:'#4fa2dc',trunk:'#6b4429',leaf:'#4a9a3f',leaf2:'#58ab4a',stone:'#b5b0a2',wall:'#d2b886',roof:'#7a7a80',glass:'#6a7a8a',door:'#4a2f1a',hay:'#e0c060',wood:'#7a4a2a',sheep:'#f2f0e6',duck:'#f5f5f5',hair:'#6b4a2f',coat:'#5a4636'});
export const woolsthorpe={
  ground:[C.g1,C.g2],field:[C.wheat1,C.wheat2],amb:[1,1,.95],
  lanes:[{pal:[C.track1,C.track2],anim:false,sp:.8,obj:(g,x,y,m)=>{box(g,x,y,5,3,C.wood,m);box(g,x,y-3,4,3,C.hay,m)}},
         {pal:[C.w1,C.w2],anim:true,sp:.6,obj:(g,x,y,m)=>box(g,x,y,2,2,C.duck,m)}],
  scatter:r=>r<.07?'tree':r<.1?'wall':r<.13?'hay':r<.18?'sheep':null,
  landmarks:[{at:.2,side:-1,kind:'sundial',bld:1,mk:18,info:{n:'El reloj de sol de Newton',c:'#ffd23f',t:['De niño, Newton talló relojes de sol en los muros de la casa; medir el movimiento de la sombra lo fascinaba.','Uno de ellos se conserva hoy en la Royal Society, en Londres.']}},{at:.45,side:1,kind:'church',bld:1,mk:32},{at:.12,side:-1,kind:'manor',bld:1,mk:36},{at:.72,side:1,kind:'appletree'},{at:.72,side:1,kind:'newton',dk:-3,talk:{n:'Isaac Newton',c:'#ffd23f',t:['Estoy en Woolsthorpe: la peste cerró la Universidad de Cambridge y volví a casa de mi familia.','Aquí desarrollé las fluxiones, mi forma de medir cómo cambian las cantidades.','Años después conté que ver caer una manzana me hizo pensar en la gravedad.']}}],
  draw(g,k,x,y,m,t){
    if(k==='sundial'){box(g,x,y,2,5,C.stone,m);box(g,x,y-5,3,1,C.stone,m);g.fillStyle='#4a2f1a';g.fillRect(x,y-9,1,4)}   // reloj de sol (Newton talló uno en el muro de la casa)
    else if(k==='church'){box(g,x+9,y+3,7,8,C.stone,m);box(g,x+9,y-5,7,2,C.roof,m);box(g,x,y,5,16,C.stone,m);box(g,x,y-16,4,2,C.roof,m);box(g,x,y-18,3,2,C.roof,m);box(g,x,y-20,2,2,C.roof,m);box(g,x,y-22,1,3,C.roof,m);g.fillStyle='#6a7a8a';g.fillRect(x-1,y-12,2,4)}   // iglesia con aguja
    else if(k==='tree'||k==='appletree'){const big=k==='appletree',th=big?9:7;
      box(g,x,y,2,th,C.trunk,m);box(g,x,y-th,big?8:6,big?10:8,C.leaf,m);box(g,x,y-th-(big?10:8),big?5:4,3,C.leaf2,m);
      g.fillStyle='#d63b2f';g.fillRect(x-5,y-th-3,2,2);g.fillRect(x+3,y-th-2,2,2);
      if(big){const u=t%7,f=Math.min(1,Math.max(0,u-3));g.fillRect(x+7,u<4?y-14+f*f*14:y,2,2)}}
    else if(k==='wall')box(g,x,y,4,3,C.stone,m);
    else if(k==='hay'){box(g,x,y,4,4,C.hay,m);box(g,x,y-4,3,2,C.hay,m)}
    else if(k==='sheep'){box(g,x,y,3,3,C.sheep,m);g.fillStyle='#2a2a2a';g.fillRect(x+3,y-4,2,2)}
    else if(k==='manor'){box(g,x,y,12,12,C.wall,m);box(g,x,y-12,13,2,C.roof,m);box(g,x,y-14,9,3,C.roof,m);box(g,x,y-17,5,2,C.roof,m);box(g,x+4,y-19,2,5,C.stone,m);
      g.fillStyle=`rgba(230,230,230,${.6-((t*3)%8)/16})`;g.fillRect(x+3,y-26-((t*3)%8),3,2);
      g.fillStyle='#6a7a8a';g.fillRect(x+3,y-8,3,3);g.fillRect(x+7,y-6,3,3);g.fillStyle='#4a2f1a';g.fillRect(x-8,y-7,3,7)}
    else if(k==='newton'){person(g,x,y,t,C.hair,C.coat,m);g.fillStyle='#f4ecd0';g.fillRect(x+4,y-8,3,2);
      const u=t%7;if(u>4&&u<6.5){g.fillStyle='#ffd23f';g.fillRect(x-1,y-30,2,4);g.fillRect(x-1,y-25,2,2)}}
  },
  // notación de fluxiones (letras con punto) flotando
  fx(g,W,H,t,wt){g.font='10px monospace';g.textAlign='center';
    for(let i=0;i<6;i++){const p=(t*.06+i/6)%1,y=H-p*H,a=wt(y)*Math.sin(p*Math.PI)*.8;if(a<.05)continue;
      g.fillStyle=`rgba(60,40,20,${a})`;g.fillText(['ẋ','ẏ','ẍ','ż','ẋ','ẏ'][i],rnd(i+3)*W*.9+W*.05+Math.sin(t+i)*5,y)}}
};
