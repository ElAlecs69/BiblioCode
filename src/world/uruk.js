// Uruk, sur de Mesopotamia (hoy Irak), hacia 3300 a. C.: contables del templo llevan cuentas de grano y ovejas con fichas de arcilla
// y luego en tablillas (primeros números escritos). Ciudad de adobe, zigurat, palmeras datileras y campos de cebada; sin ríos en primer plano.
import {rnd,box,palette} from './iso.js';
import {person} from './char.js';
const C=palette({s1:'#dcc48e',s2:'#d2b883',b1:'#a9b556',b2:'#9aa84c',r1:'#b8946a',r2:'#ad8a60',mud:'#c9a574',mud2:'#b8925f',white:'#f1ead6',trunk:'#7a5a34',frond:'#4d8a3a',jar:'#b5683a',sheep:'#efeadb',wood:'#7a4a2a',grain:'#e0c060',skin:'#b98a5f',hair:'#1f140e',kilt:'#efe6d0',kilt2:'#c9b88a',skinW:'#f2c6a0',hairW:'#8a8a8a',coat:'#5a4a6a',clay:'#c47a4a',tab:'#b88a58'});
export const uruk={
  ground:[C.s1,C.s2],field:[C.b1,C.b2],amb:[1,.93,.78],laneP:.09,
  lanes:[{pal:[C.r1,C.r2],anim:false,sp:.8,obj:(g,x,y,m)=>{box(g,x,y,5,3,C.wood,m);box(g,x,y-3,4,3,C.grain,m)}}],
  scatter:r=>r<.05?'palm':r<.1?'house':r<.14?'jar':r<.18?'sheep':null,
  landmarks:[{at:.6,side:-1,kind:'wall',bld:1,mk:18},{at:.8,side:1,kind:'stele',bld:1,mk:18},{at:.12,side:-1,kind:'ziggurat',bld:1,mk:30,fact:'whitetemple'},{at:.35,side:1,kind:'granary',bld:1,mk:20,info:{n:'Almacén del templo',c:'#ffd23f',t:['Los templos guardaban cebada, cerveza y lana, y repartían raciones a quienes trabajaban para ellos.','Las tablillas más antiguas de Uruk no son poemas: son cuentas de esas raciones, ovejas y sacos.']}},
    {at:.45,side:-1,kind:'table'},
    {at:.45,side:-1,kind:'scribe',dk:-3,talk:{n:'Contable de Uruk (nombre desconocido)',c:'#ffd23f',t:['Llevo las cuentas del templo: sacos de cebada, ovejas, jarras de aceite.','Antes usábamos fichas de arcilla: una ficha por cada medida. Tres medidas de cebada, tres conos.','Guardar tantas fichas era un lío, así que empezamos a marcar los números en tablillas de arcilla.']}},
    {at:.7,side:1,kind:'shepherd',talk:{n:'Pastor de Uruk (nombre desconocido)',c:'#ffd23f',t:['Cada mañana cuento mis ovejas con los dedos y las fichas. Una por una, sin repetir.','Si al anochecer sobra o falta una ficha, ¡sé que se perdió una oveja!']}},
    {at:.9,side:-1,kind:'denise',talk:{n:'Denise Schmandt-Besserat',c:'#7fd1ff',t:['Soy arqueóloga de la Universidad de Texas en Austin. Estudio las fichas de arcilla del Cercano Oriente.','Propuse que esas fichas fueron un primer paso hacia la escritura: antes de escribir palabras, se escribieron cuentas.','No todos los expertos coinciden con mi teoría: ¡la ciencia también se debate!']}}],
  draw(g,k,x,y,m,t){
    if(k==='wall'){box(g,x,y,12,8,C.mud2,m);[-8,-3,2,7].forEach(d=>box(g,x+d,y-8,2,2,C.mud,m));g.fillStyle='#3a2616';g.fillRect(x-2,y-6,4,6)}   // muralla de adobe con puerta
    else if(k==='stele'){box(g,x,y,3,10,C.tab,m);g.fillStyle='#7a5a3a';for(let i=0;i<3;i++)g.fillRect(x-1,y-8+i*3,3,1)}   // estela con signos
    else if(k==='palm'){box(g,x,y,2,12,C.trunk,m);g.fillStyle='#4d8a3a';g.fillRect(x-6,y-14,12,2);g.fillRect(x-4,y-16,8,2);g.fillRect(x-7,y-12,3,2);g.fillRect(x+4,y-12,3,2)}
    else if(k==='house'){box(g,x,y,7,8,C.mud,m);box(g,x,y-8,7,1,C.mud2,m);g.fillStyle='#4a3020';g.fillRect(x-1,y-5,3,5)}
    else if(k==='jar'){box(g,x,y,2,4,C.jar,m);box(g,x,y-4,1,1,C.jar,m)}
    else if(k==='sheep'){box(g,x,y,3,3,C.sheep,m);g.fillStyle='#2a2a2a';g.fillRect(x+3,y-4,2,2)}
    else if(k==='ziggurat'){box(g,x,y,14,6,C.mud,m);box(g,x,y-6,11,6,C.mud2,m);box(g,x,y-12,8,6,C.mud,m);box(g,x,y-18,5,5,C.white,m)}
    else if(k==='granary'){box(g,x,y,8,8,C.mud2,m);box(g,x,y-8,6,3,C.mud,m);box(g,x,y-11,3,2,C.mud,m)}
    else if(k==='table'){box(g,x,y,8,4,C.wood,m);for(let i=0;i<4;i++)box(g,x-4+i*3,y-4,1,1,C.clay,m);box(g,x+3,y-4,2,1,C.tab,m)}
    else if(k==='scribe'){person(g,x,y,t,C.hair,C.kilt,m,C.skin);g.fillStyle='#b88a58';g.fillRect(x+4,y-8,4,3)}
    else if(k==='shepherd'){person(g,x,y,t+1,C.hair,C.kilt2,m,C.skin);box(g,x+8,y+2,3,3,C.sheep,m)}
    else if(k==='denise'){person(g,x,y,t,C.hairW,C.coat,m,C.skinW);g.fillStyle='#c47a4a';g.fillRect(x+4,y-8,3,3)}
  },
  // fichas de arcilla (conos, esferas, discos) flotando
  fx(g,W,H,t,wt){for(let i=0;i<8;i++){const p=(t*.06+i/8)%1,y=H-p*H,a=wt(y)*Math.sin(p*Math.PI)*.85;if(a<.05)continue;
    const x=rnd(i+3)*W*.9+W*.05+Math.sin(t+i)*5;g.fillStyle=`rgba(150,85,45,${a})`;
    if(i%3===0){g.fillRect(x-2,y,4,4)}else if(i%3===1){g.fillRect(x-1,y-3,2,2);g.fillRect(x-2,y-1,4,2);g.fillRect(x-3,y+1,6,2)}else g.fillRect(x-3,y,6,2)}}
};
