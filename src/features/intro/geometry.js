// Cinemáticas de Geometría Analítica: contexto → idea → misión.
import {M,W,H,sky,txt} from './kit.js';
import {PROG} from '../../data/programming-content.js';
import {GA} from '../../data/geometry-content.js';
import {PHYS} from '../../data/physics-content.js';
import {LA} from '../../data/algebra-lineal.js';
const line=(g,a,b,c,d,col)=>{g.strokeStyle=col;g.lineWidth=1.5;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke()};
const plot=f=>(g,t)=>{sky(g,[16,22,28],[28,43,58]);line(g,10,45,150,45,'#6b7d8f');line(g,80,8,80,84,'#6b7d8f');
  g.strokeStyle='#f7c84b';g.beginPath();const n=Math.min(1,t*.4+.1)*200;for(let i=0;i<=n;i++){const [x,y]=f(i/200*Math.PI*2);i?g.lineTo(80+x,45-y):g.moveTo(80+x,45-y)}g.stroke()};
const F={'ga-intro':a=>[30*Math.cos(a),30*Math.sin(a)],'ga-polar':a=>{const r=34*Math.cos(3*a);return [r*Math.cos(a),r*Math.sin(a)]},
  'ga-vectores':a=>a<3.14?[a*16,a*8]:[50-(a-3.14)*16,25+(a-3.14)*3],'ga-rectas':a=>[a*20-60,a*10-30],
  'ga-curvas':a=>[20*Math.cos(a*4),a*11-35+8*Math.sin(a*4)],'ga-superficies':a=>[a*18-56,(a-3.14)**2*7-25]};
const FP={'fi-cine':a=>[a*20-62,30-a*a*1.6],'fi-newton':a=>[a*20-62,30-a*11],'fi-energia':a=>[a*20-62,(a-3.14)**2*6-28],
  'fi-momento':a=>[a*20-62,a<3.14?18:-18],'fi-rotacion':a=>[32*Math.cos(a),32*Math.sin(a)],'fi-oscila':a=>[a*20-62,24*Math.sin(a*3)]};
Object.assign(F,FP);
PROG.forEach((s,i)=>{F[s.id]=a=>[a*20-62,((Math.floor(a*(i+2))%3)-1)*18]});
LA.forEach((s,i)=>{F[s.id]=a=>[a*20-62,(a-3.14)*(i*7-7)]});
const IDEA={'ga-intro':'Una figura es el conjunto de puntos que cumplen una condición, y esa condición puede escribirse como ecuación.',
  'ga-polar':'Cada punto se describe con una distancia al origen y un ángulo; muchas curvas se vuelven así muy sencillas.',
  'ga-vectores':'Un vector tiene magnitud y dirección. El producto punto mide alineación y el producto cruz da una normal.',
  'ga-rectas':'Una recta queda fijada por un punto y una dirección; un plano, por un punto y su vector normal.',
  'ga-curvas':'Al dar x, y, z en función de un parámetro, la curva se recorre y su derivada señala la tangente.',
  'ga-superficies':'Cortar una superficie con planos revela cónicas que permiten reconocerla y dibujarla.'};
export const geometryIntros=Object.fromEntries([...GA,...PHYS,...PROG,...LA].map(s=>{const paint=plot(F[s.id]),sc=(tag,title,text)=>({tag,title,text,paint:(g,t)=>{paint(g,t);txt(g,title,80,10,'#e7eef5',8)}});
  return [s.id,{xp:30,w:W,h:H,scenes:[sc('EL CONTEXTO',s.people[0][0],s.people[0][1].join(' ')),sc('LA IDEA','La herramienta',s.idea||IDEA[s.id]),
    sc('TU MISIÓN',s.place,`Resolverás los ejercicios de la sección y después enfrentarás a ${s.boss}. ${s.egg}`)]}]}));
