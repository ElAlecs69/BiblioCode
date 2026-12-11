// Animación introductoria de la Sección 2: Uruk y las fichas de arcilla (hacia 3300 a. C.).
// Fuentes: D. Schmandt-Besserat (Univ. de Texas), CDLI/Englund sobre protocuneiforme: tablillas numéricas c. 3350–3000 a. C.
import {box,palette} from '../../world/iso.js';
import {person} from '../../world/char.js';
import {M,W,H,sky,land,txt} from './kit.js';
const C=palette({mud:'#c9a574',mud2:'#b8925f',white:'#f1ead6',skin:'#b98a5f',hair:'#1f140e',kilt:'#efe6d0',clay:'#c47a4a',trunk:'#7a5a34',skinW:'#f2c6a0',hairW:'#8a8a8a',coat:'#5a4a6a',tab:'#b88a58'});
const SAND=[[220,196,142],[210,184,131]];
const zig=(g,x,y)=>{box(g,x,y,14,6,C.mud,M);box(g,x,y-6,11,6,C.mud2,M);box(g,x,y-12,8,6,C.mud,M);box(g,x,y-18,5,5,C.white,M)};
const tok=(g,x,y,i)=>{g.fillStyle='#c47a4a';if(i%3===0)g.fillRect(x-2,y-4,5,5);else if(i%3===1){g.fillRect(x,y-5,1,1);g.fillRect(x-1,y-4,3,2);g.fillRect(x-2,y-2,5,2)}else g.fillRect(x-3,y-2,7,2)};
const SC=[
 {tag:'CONCEPTO',title:'Contar para guardar cuentas',text:'En una ciudad grande ya no basta con recordar: hay que anotar cuántos sacos, ovejas y jarras entran y salen. Primero se usaron fichas de arcilla: una ficha por cada cosa.',
  paint(g,t){sky(g,[240,200,140],[250,230,180]);land(g,34,SAND);const n=Math.min(6,1+Math.floor((t%8)/1));
   for(let i=0;i<6;i++){const x=30+i*20;box(g,x,70,5,3,C.mud2,M);if(i<n)tok(g,x,62-(i===n-1?Math.abs(Math.sin(t*6))*2|0:0),i)}
   txt(g,n+' fichas = '+n+' cosas',80,20,'#3a2a1a',9)}},
 {tag:'LUGAR',title:'Uruk, Mesopotamia',text:'Estaba en el sur de lo que hoy es Irak, entre los ríos Tigris y Éufrates. Fue una de las primeras grandes ciudades del mundo, con templo, talleres y almacenes de grano.',
  paint(g,t){sky(g,[250,190,120],[255,230,170]);land(g,40,SAND);zig(g,80,72);
   [[26,78],[134,76]].forEach(([x,y])=>{box(g,x,y,2,12,C.trunk,M);g.fillStyle='#4d8a3a';g.fillRect(x-6,y-14,12,2);g.fillRect(x-4,y-16,8,2)});
   g.fillStyle='#fff8';g.fillRect((t*6)%W,16,12,3);txt(g,'Uruk',80,12,'#3a2a1a',10)}},
 {tag:'ÉPOCA',title:'Hacia 3300 a. C.',text:'Las fichas se usaban desde hace miles de años. Hacia 3300 a. C. las guardaban en sobres de arcilla, y poco después empezaron a marcar los números en tablillas.',
  paint(g,t){sky(g,[40,30,24],[70,52,40]);g.fillStyle='#a98f6a';g.fillRect(12,52,136,2);
   [[22,'7500 a. C.','Fichas'],[84,'3300 a. C.','Sobres'],[134,'3200 a. C.','Tablillas']].forEach(([x,a,b],i)=>{const on=Math.floor(t/1.5)%3===i;g.fillStyle=on?(Math.sin(t*6)>0?'#ffd23f':'#ff9600'):'#e0d2b4';g.fillRect(x-2,on?44:48,4,on?12:8);txt(g,a,x,67,on?'#ffd23f':'#e0d2b4',7);txt(g,b,x,77,'#b9a888',7)})}},
 {tag:'PERSONAJES',title:'Contables y una arqueóloga',text:'No conocemos el nombre de los primeros contables de Uruk. Miles de años después, la arqueóloga Denise Schmandt-Besserat propuso que sus fichas fueron el primer paso hacia la escritura.',
  paint(g,t){sky(g,[250,195,125],[255,232,176]);land(g,34,SAND);box(g,40,72,8,4,[122,74,42],M);for(let i=0;i<4;i++)tok(g,30+i*5,66,i);
   person(g,26,66,t,C.hair,C.kilt,M,C.skin);txt(g,'Contable (sin nombre)',40,86,'#3a2a1a',7);
   person(g,122,70,t,C.hairW,C.coat,M,C.skinW);g.fillStyle='#c47a4a';g.fillRect(127,62,3,3);txt(g,'D. Schmandt-Besserat',122,86,'#3a2a1a',7)}}
];
export const urukIntro={w:W,h:H,scenes:SC,xp:30};
