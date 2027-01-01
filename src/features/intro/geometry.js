// Cinemáticas de Geometría Analítica: Rust calcula los puntos de las curvas;
// este módulo conserva el trazado Canvas, la localización y el catálogo de escenas.
import {M,W,H,sky,txt} from './kit.js';
import {PROG} from '../../data/programming-content.js';
import {GA} from '../../data/geometry-content.js';
import {PHYS} from '../../data/physics-content.js';
import {LA} from '../../data/algebra-lineal.js';
import {introGeometryPlot} from '../../wasm/client-logic.js';

const line=(g,a,b,c,d,col)=>{
  g.strokeStyle=col;g.lineWidth=1.5;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();
};
const plot=(id,mode,index)=>(g,t)=>{
  sky(g,[16,22,28],[28,43,58]);
  line(g,10,45,150,45,'#6b7d8f');
  line(g,80,8,80,84,'#6b7d8f');
  const points=introGeometryPlot({id,mode,index,t});
  if(!points.length)return;
  g.strokeStyle='#f7c84b';g.beginPath();
  points.forEach((point,position)=>{
    if(position===0)g.moveTo(point.x,point.y);
    else g.lineTo(point.x,point.y);
  });
  g.stroke();
};
const sceneFor=(item)=>{
  const linearIndex=LA.findIndex(value=>value.id===item.id);
  const programIndex=PROG.findIndex(value=>value.id===item.id);
  const mode=linearIndex>=0?'linear':programIndex>=0?'program':'known';
  const index=linearIndex>=0?linearIndex:Math.max(0,programIndex);
  const paint=plot(item.id,mode,index);
  const sc=(tag,title,text)=>({
    tag,title,text,
    paint:(g,t)=>{paint(g,t);txt(g,title,80,10,'#e7eef5',8)}
  });
  return [item.id,{
    xp:30,w:W,h:H,
    scenes:[
      sc('EL CONTEXTO',item.people[0][0],item.people[0][1].join(' ')),
      sc('LA IDEA','La herramienta',item.idea||IDEA[item.id]),
      sc('TU MISIÓN',item.place,`Resolverás los ejercicios de la sección y después enfrentarás a ${item.boss}. ${item.egg}`)
    ]
  }];
};
const IDEA={
  'ga-intro':'Una figura es el conjunto de puntos que cumplen una condición, y esa condición puede escribirse como ecuación.',
  'ga-polar':'Cada punto se describe con una distancia al origen y un ángulo; muchas curvas se vuelven así muy sencillas.',
  'ga-vectores':'Un vector tiene magnitud y dirección. El producto punto mide alineación y el producto cruz da una normal.',
  'ga-rectas':'Una recta queda fijada por un punto y una dirección; un plano, por un punto y su vector normal.',
  'ga-curvas':'Al dar x, y, z en función de un parámetro, la curva se recorre y su derivada señala la tangente.',
  'ga-superficies':'Cortar una superficie con planos revela cónicas que permiten reconocerla y dibujarla.'
};
export const geometryIntros=Object.fromEntries([...GA,...PHYS,...PROG,...LA].map(sceneFor));
