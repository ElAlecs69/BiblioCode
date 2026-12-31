// Un diseño propio para cada lugar de Álgebra Lineal: paleta, agua o plaza, monumento, vegetación y clima.
import {box,palette} from './iso.js';
const P=palette;
const K=P({wood:'#70472c',red:'#b8352b',gold:'#e0b04a',tile:'#27434a',white:'#eee9dc',brick:'#a04b36',slate:'#4d5566',stone:'#d8c9a3',dark:'#2c2f3a',leaf:'#3f8f55',pine:'#1f5b46',pink:'#f2a7bd',water:'#2f7fa8',water2:'#4a9cc0',road:'#8d8478',road2:'#80776c',terra:'#c96f45',plaster:'#e8b978',glow:'#ffe08a'});
const tower=(g,x,y,m,wall,roof,n,w)=>{for(let i=0;i<n;i++){box(g,x,y-i*10,w-i,7,wall,m);box(g,x,y-i*10-7,w+4-i*2,3,roof,m)}};
const gable=(g,x,y,m,wall,roof,w)=>{box(g,x,y,w,14,wall,m);for(let i=0;i<4;i++)box(g,x,y-14-i*3,w-i*3,3,roof,m);g.fillStyle='#ffe08a';g.fillRect(x-6,y-9,3,5);g.fillRect(x+3,y-8,3,5)};
const dome=(g,x,y,m,wall,roof)=>{box(g,x,y,13,14,wall,m);[12,11,8,4].forEach((w,i)=>box(g,x,y-14-i*3,w,3,roof,m));box(g,x,y-26,1,8,K.gold,m)};
const tree=(g,x,y,m,leaf,shape)=>{box(g,x,y,2,8,K.wood,m);if(shape==='cone')for(let i=0;i<5;i++)box(g,x,y-6-i*4,7-i,4,leaf,m);else if(shape==='bamboo')for(const d of[-4,0,4]){box(g,x+d,y,1,24+d,leaf,m);box(g,x+d,y-24-d,3,2,leaf,m)}else{box(g,x,y-8,8,8,leaf,m);box(g,x-4,y-14,5,5,leaf,m)}};
const lantern=(g,x,y,m,c)=>{box(g,x,y,1,16,K.dark,m);box(g,x,y-16,3,5,c,m)};
const flakes=(c,speed,drift)=>(g,W,H,t)=>{g.fillStyle=c;for(let i=0;i<45;i++){const y=(i*97+t*speed*(1+i%3*.3))%H,x=(i*211+Math.sin(t+i)*drift+t*drift+W*4)%W;g.fillRect(x|0,y|0,2,2)}};
const river=(edge,w)=>(gx,gy,xn)=>Math.abs(xn-edge-Math.sin(gy*.25)*.06)<w?{pal:[K.water,K.water2],anim:true}:null;
const plaza=(gx,gy,xn)=>Math.abs(xn)<.75&&((gy%18)+18)%18<3?{pal:[K.stone,K.road],anim:false}:null;
const S=(ground,field,sky,far,monument,leaf,shape,deco,region,fx)=>({ground,field,sky,far,monument,leaf,shape,deco,region,fx});
const G=(a,b)=>P({a,b});
const g2=(a,b)=>{const p=G(a,b);return [p.a,p.b]};
export const SCENES={
 'al-sistemas':S(g2('#c9a35a','#bd974f'),g2('#8fa548','#d8b84a'),['#f08a5d','#ffe3b0'],['#7d4f50','#b5755a'],(g,x,y,m)=>tower(g,x,y,m,K.red,K.tile,4,11),K.leaf,'bamboo',K.red,river(.72,.07),null),
 'al-matrices':S(g2('#69736c','#616a64'),g2('#4f7a52','#5d865c'),['#6f7890','#c9c4bd'],['#4a4f63','#6b6f82'],(g,x,y,m)=>{tower(g,x,y,m,K.stone,K.slate,1,9);box(g,x,y-10,6,26,K.stone,m);box(g,x,y-36,7,8,K.white,m);for(let i=0;i<4;i++)box(g,x,y-44-i*3,7-i*2,3,K.slate,m)},K.pine,'round',K.glow,river(-.62,.12),flakes('rgba(230,230,235,.35)',4,14)),
 'al-espacios':S(g2('#6f9a55','#668f4e'),g2('#4d7a63','#c9b45a'),['#3f8fc4','#cfeaf3'],['#2f6a6a','#549188'],(g,x,y,m)=>{gable(g,x,y,m,K.brick,K.terra,15);box(g,x-9,y,4,36,K.brick,m);box(g,x-9,y-36,5,4,K.pine,m)},K.leaf,'round',K.white,river(.55,.14),null),
 'al-ortogonal':S(g2('#4f7d45','#487340'),g2('#3d6a3c','#8aa04c'),['#223a6b','#8fa9d6'],['#1d3d3a','#2e5a4f'],(g,x,y,m)=>dome(g,x,y,m,K.white,K.slate),K.pine,'cone',K.glow,plaza,flakes('#fff6b0',2,6)),
 'al-det':S(g2('#b9a58c','#ad9981'),g2('#7fa86a','#e6c9cf'),['#f7a8b8','#ffe9e0'],['#7a6a9a','#b59ac0'],(g,x,y,m)=>{tower(g,x,y,m,K.white,K.dark,3,14);box(g,x,y-31,1,6,K.gold,m);box(g,x+16,y,2,20,K.red,m);box(g,x+26,y,2,20,K.red,m);box(g,x+21,y-20,10,3,K.red,m)},K.pink,'round',K.red,river(-.7,.08),flakes('#ffc1d0',14,10)),
 'al-propios':S(g2('#dfe5ea','#d3dae1'),g2('#8fa58c','#dfe5ea'),['#5b6fa8','#e6d9ee'],['#545a7c','#7d83a3'],(g,x,y,m)=>{gable(g,x,y,m,K.stone,K.slate,14);for(const d of[-9,9]){box(g,x+d,y,4,34,K.stone,m);box(g,x+d,y-34,5,3,K.slate,m)}},K.pine,'cone',K.gold,river(.68,.13),flakes('#ffffff',11,8)),
 'al-svd':S(g2('#d9a066','#cf955c'),g2('#7d9a45','#b5a94f'),['#1f9bb8','#ffe0a3'],['#6b7f3f','#98a355'],(g,x,y,m)=>{gable(g,x,y,m,K.plaster,K.terra,14);box(g,x+14,y,5,40,K.plaster,m);box(g,x+14,y-40,6,4,K.terra,m)},K.pine,'cone',K.terra,plaza,null),
 'al-transform':S(g2('#a9a3b5','#9e98ab'),g2('#6c8f5a','#b98a4a'),['#4b3f8f','#f4b183'],['#dfe6f5','#8d86b8'],(g,x,y,m)=>{dome(g,x,y,m,K.plaster,K.slate);box(g,x,y-34,3,12,K.stone,m);box(g,x,y-46,1,10,K.gold,m)},K.terra,'round',K.glow,river(-.55,.1),flakes('#f0c060',9,16))
};
export const draw=(v)=>({monument:(g,x,y,m)=>v.monument(g,x,y,m),tree:(g,x,y,m)=>tree(g,x,y,m,v.leaf,v.shape),lamp:(g,x,y,m)=>lantern(g,x,y,m,v.deco),road:K});
