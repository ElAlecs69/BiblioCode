// Ishango, orillas del lago Eduardo (hoy frontera RD Congo–Uganda, África central), hace unos 20 000 años (Paleolítico superior).
// Pescadores y recolectores Homo sapiens que tallaron el hueso de Ishango (hallado en 1950 por J. de Heinzelin). No conocemos sus nombres.
import {rnd,box,palette} from './iso.js';
import {person} from './char.js';
const C=palette({g1:'#86a64c',g2:'#7c9c44',d1:'#c8b25a',d2:'#bea850',t1:'#c9a477',t2:'#bd9869',w1:'#4f9bd1',w2:'#4590c6',trunk:'#6e4a2c',leaf:'#6a8f36',leaf2:'#7da23f',rock:'#9a948a',thatch:'#b99a54',thatch2:'#a8873f',pole:'#6b4429',hippo:'#7b7480',hair:'#1f140e',skin:'#6b4429',skin2:'#7a5233',cloth:'#a8672f',cloth2:'#8a4a26',reed:'#5f8a3a',bone:'#e8dcc0',basket:'#9a6b34',fish:'#c9d6e0',sand1:'#e0cf9a',sand2:'#d6c48e',hairW:'#6b4a2f',coat:'#4a5a6a',skinW:'#f2c6a0'});
const SYM=['|','||','|||','||||','1','2','3','5'];
export const ishango={
  ground:[C.g1,C.g2],field:[C.d1,C.d2],amb:[1,.97,.88],laneP:.07,
  // un único lago en el borde derecho, con orilla de arena y contorno irregular (no franjas de río)
  region(gx,gy,fx,d){const s=.6+.06*Math.sin(d*.09)+.04*Math.sin(d*.31);
    return fx>s?{pal:[C.w1,C.w2],anim:1}:fx>s-.07?{pal:[C.sand1,C.sand2]}:null},
  lanes:[{pal:[C.t1,C.t2],anim:false,sp:.7,obj:(g,x,y,m)=>{box(g,x,y,3,3,C.basket,m);box(g,x,y-3,2,2,C.fish,m)}}],
  scatter:r=>r<.06?'acacia':r<.1?'rock':r<.16?'reed':null,
  landmarks:[{at:.2,side:1,kind:'rack',bld:1,mk:18},{at:.42,side:-1,kind:'bonepost',bld:1,mk:26,fact:'tally'},{at:.06,side:-1,kind:'hut',bld:1,mk:22},{at:.12,side:-1,kind:'hut',dk:4},
    {at:.3,side:-1,kind:'fire'},
    {at:.3,side:-1,kind:'carver',dk:-3,talk:{n:'Tallador de Ishango (nombre desconocido)',c:'#ffb347',t:['No sabemos cómo se llamaba, pero su hueso sobrevivió unos 20 000 años.','Con un trozo de cuarzo en la punta grababa muescas, una por una. Cada marca pudo ser un pez, un día o una luna.','Nadie sabe con certeza para qué lo usó. ¡Sigue siendo un misterio de las matemáticas!']}},
    {at:.3,side:-1,kind:'kid',dk:3},
    {at:.55,side:1,kind:'hippo',talk:{n:'Hipopótamo del lago Eduardo',c:'#9fb0b8',t:['El lago Eduardo llegó a tener una de las mayores poblaciones de hipopótamos del mundo.','Hoy en Ishango aún viven los últimos hipopótamos importantes del lago.']}},
    {at:.7,side:-1,kind:'carver2',talk:{n:'Pescador de Ishango (nombre desconocido)',c:'#ffb347',t:['Los restos hallados muestran una comunidad que vivía de pescar y recolectar junto al lago.','Imagina que cuenta sus peces para saber si alcanzan para todos. Es solo una hipótesis, ¡pero nos sirve para practicar!']}},
    {at:.9,side:-1,kind:'heinzelin',talk:{n:'Jean de Heinzelin de Braucourt',c:'#7fd1ff',t:['Soy geólogo belga. En 1950 excavé la orilla congoleña del lago Eduardo, cerca de Ishango.','Entre restos humanos y muchas herramientas de piedra de una pequeña comunidad pescadora, encontré un hueso de unos 10 cm con cuarzo en la punta.','Lo llevé a Bruselas: hoy se conserva en el Instituto Real Belga de Ciencias Naturales.']}}],
  draw(g,k,x,y,m,t){
    if(k==='rack'){box(g,x-7,y,1,10,C.pole,m);box(g,x+7,y,1,10,C.pole,m);box(g,x,y-10,7,1,C.pole,m);g.fillStyle='#c9d3d8';for(let i=0;i<3;i++)g.fillRect(x-5+i*5,y-9,2,5)}   // rack de secado de pescado
    else if(k==='bonepost'){box(g,x,y,4,2,C.rock,m);box(g,x,y-2,2,16,C.bone,m);g.fillStyle='#6b5a3a';for(let i=0;i<5;i++)g.fillRect(x-2,y-15+i*3,2,1);g.fillStyle='#fff';g.fillRect(x-1,y-20,2,2)}   // tótem con muescas, como el hueso de Ishango
    else if(k==='acacia'){box(g,x,y,2,10,C.trunk,m);box(g,x,y-10,9,3,C.leaf,m);box(g,x,y-13,6,2,C.leaf2,m)}
    else if(k==='rock')box(g,x,y,3,3,C.rock,m);
    else if(k==='reed'){g.fillStyle='#5f8a3a';g.fillRect(x-1,y-8,1,8);g.fillRect(x+1,y-6,1,6)}
    else if(k==='hut'){box(g,x,y,7,5,C.pole,m);box(g,x,y-5,7,4,C.thatch,m);box(g,x,y-9,5,3,C.thatch2,m);box(g,x,y-12,3,3,C.thatch,m)}
    else if(k==='fire'){box(g,x,y,3,2,C.rock,m);const f=Math.sin(t*14)>0;g.fillStyle='#ff8a1f';g.fillRect(x-2,y-6-(f?1:0),4,5);g.fillStyle='#ffd23f';g.fillRect(x-1,y-5,2,3)}
    else if(k==='hippo'){box(g,x,y,6,4,C.hippo,m);box(g,x+6,y-1,3,3,C.hippo,m);g.fillStyle='#222';g.fillRect(x+7,y-5,1,1);g.fillRect(x+4,y-5,1,1)}
    else if(k==='carver'){person(g,x,y,t,C.hair,C.cloth,m,C.skin);g.fillStyle='#e8dcc0';g.fillRect(x+4,y-8,5,2);const u=t%3;if(u<1){g.fillStyle='#fff';g.fillRect(x+9,y-9,1,1)}}
    else if(k==='carver2')person(g,x,y,t+1,C.hair,C.cloth2,m,C.skin2);
    else if(k==='heinzelin'){person(g,x,y,t,C.hairW,C.coat,m,C.skinW);g.fillStyle='#e8dcc0';g.fillRect(x+4,y-8,5,2);g.fillStyle='#8a6a3a';g.fillRect(x-4,y-19,8,2);g.fillRect(x-3,y-20,6,1)}
    else if(k==='kid'){person(g,x,y+3,t+2,C.hair,C.cloth2,m,C.skin2)}
  },
  // marcas de conteo flotando
  fx(g,W,H,t,wt){g.font='10px monospace';g.textAlign='center';
    for(let i=0;i<8;i++){const p=(t*.06+i/8)%1,y=H-p*H,a=wt(y)*Math.sin(p*Math.PI)*.85;if(a<.05)continue;
      g.fillStyle=`rgba(60,35,15,${a})`;g.fillText(SYM[i],rnd(i+3)*W*.9+W*.05+Math.sin(t+i)*5,y)}}
};
