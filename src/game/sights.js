// Estructuras históricas de cada paisaje (pixel art a media distancia). Cada dibujo se apoya en (x,by) y crece hacia arriba.
// Solo hay edificios que existían en la época de la unidad. Añadir uno: una función en S y su nombre en THEMES[mundo].sights.
const R=(g,x,by,dx,dy,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+dx),Math.round(by-dy-h),w,h)};
const S={
  // —— Ishango (Edad de Piedra) ——
  hut(g,x,by){for(let i=0;i<7;i++)R(g,x,by,i,i*2,16-2*i,2,i%2?'#8a6a3a':'#b8935a');R(g,x,by,6,0,4,6,'#3a2616');R(g,x,by,7,14,2,2,'#6b4429')},
  rack(g,x,by){R(g,x,by,0,0,1,10,'#6b4429');R(g,x,by,17,0,1,10,'#6b4429');R(g,x,by,0,9,18,1,'#8a6a3a');[3,7,11,14].forEach(d=>{R(g,x,by,d,5,2,4,'#c9d3d8');R(g,x,by,d,5,1,1,'#7d8e96')})},
  tally(g,x,by){R(g,x,by,-3,0,9,2,'#9a948a');R(g,x,by,0,2,3,24,'#e8dcc0');[5,8,11,14,19,22].forEach((d,i)=>R(g,x,by,0,d,i<4?3:2,1,'#6b5a3a'));R(g,x,by,0,26,3,1,'#cdbf9c')},
  // —— Uruk (~3300 a. C.) ——
  whitetemple(g,x,by){R(g,x,by,0,0,42,6,'#a98a5c');R(g,x,by,5,6,32,6,'#b89868');R(g,x,by,10,12,22,6,'#c4a374');R(g,x,by,19,0,4,18,'#8a6a40');
    R(g,x,by,14,18,14,9,'#f3ead2');R(g,x,by,13,27,16,2,'#d8ccb0');R(g,x,by,19,18,4,6,'#6b4a2a');[15,25].forEach(d=>R(g,x,by,d,21,1,6,'#d8ccb0'))},
  wall(g,x,by){R(g,x,by,0,0,58,10,'#b98a52');R(g,x,by,0,0,58,2,'#8a6a40');for(let i=0;i<7;i++)R(g,x,by,i*9,10,5,3,'#b98a52');
    R(g,x,by,-2,0,9,16,'#c49660');R(g,x,by,50,0,9,16,'#c49660');R(g,x,by,26,0,8,7,'#4a3320');R(g,x,by,27,7,6,1,'#4a3320')},
  stele(g,x,by){R(g,x,by,0,0,11,17,'#cdb08a');R(g,x,by,1,17,9,1,'#cdb08a');for(let i=0;i<4;i++){R(g,x,by,2,3+i*4,7,1,'#7a5a3a');R(g,x,by,3+i%2,2+i*4,1,2,'#7a5a3a');R(g,x,by,6+i%2,2+i*4,1,2,'#7a5a3a')}},
  // —— Woolsthorpe (Lincolnshire, 1666) ——
  manor(g,x,by){R(g,x,by,0,0,38,13,'#d9cfb0');R(g,x,by,0,0,38,2,'#b8ad8e');for(let i=0;i<7;i++)R(g,x,by,-2+i*1.4,13+i,42-i*2.8,1,i%2?'#6a5a48':'#7a6a58');
    [7,28].forEach(d=>R(g,x,by,d,15,3,10,'#a89a80'));[4,11,24].forEach(d=>R(g,x,by,d,6,4,4,'#3a4a5c'));R(g,x,by,17,0,5,9,'#5a3a22');
    R(g,x,by,31,8,4,4,'#f4e08a');R(g,x,by,32,9,1,2,'#6b4429')},   // el reloj de sol que Newton talló en el muro
  church(g,x,by){R(g,x,by,10,0,22,9,'#cfc7b0');R(g,x,by,9,9,24,2,'#7a6a58');R(g,x,by,0,0,10,19,'#cfc7b0');R(g,x,by,4,11,2,5,'#3a4a5c');
    for(let i=0;i<9;i++)R(g,x,by,i/2,19+i,10-i,1,'#6a6a78');R(g,x,by,4.5,28,1,3,'#6a6a78')},
  trinity(g,x,by){R(g,x,by,0,0,44,12,'#cbbd96');R(g,x,by,0,0,44,2,'#a89b78');R(g,x,by,14,12,16,8,'#d6c9a4');R(g,x,by,18,0,8,9,'#3a3040');R(g,x,by,19,9,6,1,'#3a3040');
    [14,28].forEach(d=>R(g,x,by,d,20,2,3,'#d6c9a4'));[0,41].forEach(d=>{R(g,x,by,d,12,3,10,'#cbbd96');R(g,x,by,d,22,3,1,'#a89b78')});
    [4,10,32,38].forEach(d=>R(g,x,by,d,5,3,4,'#3a4a5c'));R(g,x,by,20,13,4,4,'#f4e08a')},   // Gran Puerta de Trinity College (Cambridge)
  // —— París (1675) ——
  notredame(g,x,by){R(g,x,by,0,0,36,24,'#c9bfa6');R(g,x,by,0,0,36,2,'#a89e88');R(g,x,by,0,24,11,6,'#c9bfa6');R(g,x,by,25,24,11,6,'#c9bfa6');
    [0,2,4,6,8].forEach(i=>{R(g,x,by,i*2.2,30,1,2,'#c9bfa6');R(g,x,by,25+i*2.2,30,1,2,'#c9bfa6')});[3,28].forEach(d=>R(g,x,by,d,24,3,5,'#3a3040'));
    R(g,x,by,0,17,36,1,'#a89e88');R(g,x,by,14,12,8,8,'#5a6a8a');R(g,x,by,17,12,2,8,'#c9bfa6');R(g,x,by,14,15,8,2,'#c9bfa6');[4,16,28].forEach(d=>R(g,x,by,d,0,4,9,'#3a3040'))},
  observatoire(g,x,by){R(g,x,by,0,0,44,15,'#d4cdb6');R(g,x,by,0,0,44,2,'#b3ab94');R(g,x,by,15,15,14,5,'#d4cdb6');R(g,x,by,15,20,14,2,'#6a6a78');
    [-2,37].forEach(d=>{R(g,x,by,d,15,9,8,'#d4cdb6');R(g,x,by,d+1,23,7,2,'#6a6a78')});for(let i=0;i<6;i++)R(g,x,by,4+i*6,5,3,6,'#3a4a5c')},
  pontneuf(g,x,by){R(g,x,by,0,7,54,3,'#a89e88');R(g,x,by,0,0,54,7,'#bdb39a');for(let i=0;i<4;i++){R(g,x,by,4+i*13,0,8,5,'#3a3550');R(g,x,by,5+i*13,5,6,1,'#3a3550')}[0,53].forEach(d=>R(g,x,by,d,10,1,5,'#8a8068'))},
  louvre(g,x,by){R(g,x,by,0,0,60,6,'#c9c0a8');for(let i=0;i<15;i++)R(g,x,by,i*4,6,2,11,'#e8e0c8');R(g,x,by,0,17,60,3,'#b8ae94');
    for(let i=0;i<4;i++)R(g,x,by,22+i*2,20+i,16-i*4,1,'#b8ae94')}
};
import {SIGHTS_EXT} from './sights-ext.js';
Object.assign(S,SIGHTS_EXT);
import {SIGHTS_SOCIETY} from './sights-society.js';
Object.assign(S,SIGHTS_SOCIETY);
// Monumentos de Geometría Analítica: ejes, rosa, vectores, plano, hélice y paraboloide.
const gaDraw=pts=>(g,x,by)=>{g.fillStyle='#7a6a55';g.fillRect(x,by-4,26,4);g.fillStyle='#ffd23f';for(let i=0;i<=60;i++){const [a,b]=pts(i/60);g.fillRect(Math.round(x+13+a),Math.round(by-18+b),1,1)}};
const T2=Math.PI*2;
Object.assign(S,{'ga-intro':gaDraw(t=>t<.5?[t*48-12,0]:[0,(t-.75)*48]),
  'ga-polar':gaDraw(t=>{const r=12*Math.cos(2*t*T2);return [r*Math.cos(t*T2),r*Math.sin(t*T2)]}),
  'ga-vectores':gaDraw(t=>t<.5?[-12+t*48,12-t*40]:[-12+(t-.5)*30,12-(t-.5)*48]),
  'ga-rectas':gaDraw(t=>{const k=(t*4)%1,e=[[-12,4],[0,-8],[12,-2],[0,10]],i=Math.floor(t*4)%4,a=e[i],b=e[(i+1)%4];return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]}),
  'ga-curvas':gaDraw(t=>[10*Math.cos(t*T2*3),12-t*24+3*Math.sin(t*T2*3)]),
  'ga-superficies':gaDraw(t=>t<.6?[t*40-12,12-((t*40-12)**2)/6]:[12*Math.cos((t-.6)*T2*2.5),-12+3*Math.sin((t-.6)*T2*2.5)])});
// Monumentos de Física: caída, fuerza, energía, choque, giro y onda.
Object.assign(S,{'fi-cine':gaDraw(t=>[t*24-12,t*t*24-12]),'fi-newton':gaDraw(t=>t<.6?[t*40-12,0]:[12-(t-.6)*20,(t<.8?-1:1)*Math.abs(t-.8)*30-(t<.8?0:0)]),
  'fi-energia':gaDraw(t=>[t*24-12,10-((t*24-12)**2)/7]),'fi-momento':gaDraw(t=>[(t<.5?-6:6)+6*Math.cos(t*T2*2),6*Math.sin(t*T2*2)]),
  'fi-rotacion':gaDraw(t=>t<.7?[11*Math.cos(t/.7*T2),11*Math.sin(t/.7*T2)]:[(t-.7)*36,0]),'fi-oscila':gaDraw(t=>[t*24-12,9*Math.sin(t*T2*2)])});
// Monumentos de Programación I: pasos, caja, bifurcación, ciclo, módulo e índices.
const path=p=>gaDraw(t=>{const n=p.length-1,i=Math.min(n-1,Math.floor(t*n)),k=t*n-i;return [p[i][0]+(p[i+1][0]-p[i][0])*k,p[i][1]+(p[i+1][1]-p[i][1])*k]});
Object.assign(S,{'pr-algoritmos':path([[-12,12],[-4,12],[-4,2],[4,2],[4,-8],[12,-8]]),'pr-variables':path([[-10,-8],[10,-8],[10,10],[-10,10],[-10,-8]]),
  'pr-condicionales':path([[0,12],[0,0],[-11,-11],[0,0],[11,-11]]),'pr-ciclos':gaDraw(t=>[11*Math.cos(t*T2*.85),11*Math.sin(t*T2*.85)]),
  'pr-funciones':path([[-12,0],[-6,0],[-6,-8],[6,-8],[6,8],[-6,8],[-6,0],[12,0]]),'pr-arreglos':path([[-12,-5],[12,-5],[12,5],[-12,5],[-12,-5],[-4,-5],[-4,5],[4,5],[4,-5]])});
Object.assign(S,{'al-sistemas':gaDraw(t=>[t*24-12,(Math.floor(t*12)%3-1)*7]),
  'al-espacios':gaDraw(t=>t<.5?[-12+t*48,12-t*32]:[-12+(t-.5)*16,12-(t-.5)*48]),
  'al-propios':gaDraw(t=>[12*Math.cos(t*T2),6*Math.sin(t*T2)])});
for(const k of ['matrices','ortogonal','det','svd','transform'])S['al-'+k]=S['al-sistemas'];
export const SIGHTS=Object.keys(S);
export const drawSight=(g,kind,x,by)=>S[kind]?.(g,x,by);
