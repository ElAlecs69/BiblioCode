// Animación introductoria de la Unidad 1 (Ingeniería): origen del conteo. Lienzo 160×90 en estilo voxel isométrico.
// Fuentes: Instituto Real Belga de Ciencias Naturales (hueso de Ishango, 1950), Britannica, arXiv 1204.1019.
import {box,palette} from '../../world/iso.js';
import {person} from '../../world/char.js';
const C=palette({g1:'#86a64c',g2:'#7c9c44',rock:'#9a948a',skin:'#6b4429',skin2:'#7a5233',hair:'#1f140e',cloth:'#a8672f',cloth2:'#8a4a26',thatch:'#b99a54',pole:'#6b4429',hippo:'#7b7480',bone:'#e8dcc0',coat:'#4a5a6a',paper:'#eee6cf',skinW:'#f2c6a0',hairW:'#6b4a2f'});
import {M,W,H,sky,land,txt} from './kit.js';
const SC=[
 {tag:'CONCEPTO',title:'¿Qué es contar?',text:'Contar es decir cuántas cosas hay. A cada objeto le toca un número, en orden y sin repetir, y el último número dice el total. Antes de tener palabras para los números, las personas ya comparaban cantidades.',
  paint(g,t){sky(g,[120,190,235],[220,235,240]);land(g,34);const n=1+Math.floor((t%6)/1.5),k=Math.min(n,3);
   [46,80,114].forEach((x,i)=>{box(g,x,64,6,5,C.rock,M);if(i<k){g.fillStyle='#ffd23f';g.fillRect(x-2,50-(i<k-1?0:Math.sin(t*8)*1.5|0),5,7);txt(g,String(i+1),x,48,'#10222b',9)}});
   if((t%6)>4.5)txt(g,'3 piedras = 3',80,22,'#10222b',9)}},
 {tag:'LUGAR',title:'Ishango, África central',text:'Junto al lago Eduardo, cerca de las fuentes del Nilo, hoy en la frontera entre la República Democrática del Congo y Uganda. Allí vivían comunidades que pescaban, cazaban y recolectaban.',
  paint(g,t){sky(g,[250,200,130],[255,235,190]);g.fillStyle='#6a7a88';for(let x=0;x<W;x++)g.fillRect(x,30-Math.abs(Math.sin(x*.05)*10+Math.sin(x*.13)*4)|0,1,20);
   for(let y=44;y<62;y++){g.fillStyle=`rgb(${70+(y-44)},${150+(y-44)},${205})`;g.fillRect(0,y,W,1)}for(let i=0;i<12;i++){g.fillStyle='#ffffff66';g.fillRect((i*29+t*6)%W,46+i%7*2,5,1)}
   land(g,60);[[28,74],[128,76]].forEach(([x,y])=>{box(g,x,y,7,5,C.pole,M);box(g,x,y-5,7,4,C.thatch,M);box(g,x,y-9,4,3,C.thatch,M)});
   box(g,88,58+(Math.sin(t*2)*1|0),6,3,C.hippo,M);txt(g,'Lago Eduardo',80,12,'#3a2a1a',9)}},
 {tag:'ÉPOCA',title:'Hace unos 20 000 años',text:'Era el Paleolítico superior, la Edad de Piedra. El hueso de Lebombo (África austral) es aún más antiguo, de unos 40 000 años. Contar nació mucho antes de la escritura.',
  paint(g,t){sky(g,[20,26,44],[40,48,76]);for(let i=0;i<30;i++)if((i+Math.floor(t*3))%5)txt(g,'.',(i*37)%W,(i*13)%40+4,'#fff',8);
   g.fillStyle='#8a97a6';g.fillRect(12,52,136,2);const P=[[18,'40 000','Lebombo'],[52,'30 000','Lobo'],[96,'20 000','Ishango'],[142,'Hoy','']];
   P.forEach(([x,a,b],i)=>{const on=i===2;g.fillStyle=on?(Math.sin(t*6)>0?'#ffd23f':'#ff9600'):'#cfd8e0';g.fillRect(x-2,on?44:48,4,on?12:8);txt(g,a,x,66,on?'#ffd23f':'#cfd8e0',7);if(b)txt(g,b,x,75,'#9fb0b8',7)});
   txt(g,'años atrás',80,86,'#6f7f8c',7)}},
 {tag:'PERSONAJES',title:'Los talladores de Ishango',text:'No conocemos sus nombres: eran Homo sapiens que vivían de la pesca y la recolección. En 1950, el geólogo belga Jean de Heinzelin de Braucourt encontró en Ishango el hueso que dejaron.',
  paint(g,t){sky(g,[250,190,120],[255,225,170]);land(g,34);const f=Math.sin(t*14)>0;
   box(g,40,66,3,2,C.rock,M);g.fillStyle='#ff8a1f';g.fillRect(38,58-(f?1:0),4,5);g.fillStyle='#ffd23f';g.fillRect(39,59,2,3);
   person(g,24,70,t,C.hair,C.cloth,M,C.skin);person(g,58,72,t+1,C.hair,C.cloth2,M,C.skin2);g.fillStyle='#e8dcc0';g.fillRect(28,62,5,2);
   txt(g,'Talladores (sin nombre)',42,86,'#3a2a1a',7);
   person(g,122,70,t,C.hairW,C.coat,M,C.skinW);g.fillStyle=C.paper.map?'#eee6cf':'#eee6cf';g.fillRect(127,62,4,3);txt(g,'J. de Heinzelin, 1950',122,86,'#3a2a1a',7)}},
 {tag:'EL HUESO',title:'Un hueso con marcas',text:'El hueso de Ishango mide unos 10 cm, lleva un trozo de cuarzo en la punta y tiene unas 168 marcas en tres columnas. ¿Cuentas, calendario lunar o un juego de números? Nadie lo sabe con certeza.',
  paint(g,t){sky(g,[26,20,16],[48,36,28]);g.fillStyle='#d8c9a4';g.fillRect(14,24,132,42);g.fillStyle='#cdbd96';g.fillRect(14,24,132,4);g.fillStyle='#e8f4ff';g.fillRect(8,40,7,10);
   const rows=[[11,13,17,19],[3,6,4,8,10,5,5,7],[11,21,19,9]],hi=Math.floor(t*1.2)%12;let gi=0;
   rows.forEach((r,ri)=>{let x=22;r.forEach(n=>{const on=gi===hi;g.fillStyle=on?'#ff9600':'#5a4630';const s=Math.max(1,Math.min(2,(r.length>4?100:130)/n/1.6|0)||1);for(let i=0;i<n;i++){g.fillRect(x,30+ri*12,1,7);x+=ri===1?2:2}x+=5;gi++})});
   txt(g,'¿cuentas? ¿calendario?',80,80,'#ffd23f',8)}},
 {tag:'TU AVENTURA',title:'Empecemos a contar',text:'En esta unidad verás cantidades, aprenderás a contar con orden y a anotar con marcas, igual que ellos. Cada práctica de la vida real te enseña para qué sirve. ¡Vamos!',
  paint(g,t){sky(g,[130,200,240],[230,240,240]);land(g,30);const st=Math.floor((t*1.2)%6);
   for(let i=0;i<6;i++)box(g,20+i*24,76-i*6,7,3,i<=st?[255,150,0]:C.rock,M);
   person(g,20+st*24,66-st*6,t,C.hair,C.cloth,M,C.skin);txt(g,'1 · 2 · 3 · 4 · 5 · 6',80,14,'#10222b',9)}}
];
export const conteoIntro={w:W,h:H,scenes:SC,xp:30};
