// Etapa 2 · Álgebra Lineal. Secuencia basada en MIT 18.06 (Strang): sistemas y eliminación → espacios → valores propios.
// Los diálogos en primera persona son recreaciones didácticas, no citas textuales.
import {lessons} from './exercises.js';
import {BIOMES} from '../world/biomes.js';
import {THEMES} from '../game/themes.js';
import {FACTS} from '../game/facts.js';
import {box,palette} from '../world/iso.js';
import {person} from '../world/char.js';
const C=palette({yellow:'#c9a35a',yellow2:'#bd974f',millet:'#d8b84a',green:'#6f9a55',green2:'#668f4e',road:'#8d8478',road2:'#80776c',red:'#a8382c',tile:'#3f4750',wood:'#70472c',brick:'#a5553f',snow:'#dfe5ea',snow2:'#d3dae1',stone:'#cdbf9f',slate:'#56616e',coat:'#35476b',coat2:'#6b3040',hair:'#2b2320',paper:'#f1e8cf'});
export const LA=[
 {id:'al-sistemas',title:'Sistemas y eliminación',icon:'🧮',color:'#ce82ff',dark:'#a568cc',place:'Chang’an, China de la dinastía Han',boss:'Guardián de las Varillas',
  people:[['Escribano Han (nombre desconocido)',['Los Nueve capítulos sobre el arte matemático reúnen problemas de cosechas, impuestos y obras.','El capítulo 8, Fangcheng, coloca coeficientes en columnas con varillas y los elimina.']]],
  idea:'Restar múltiplos de una ecuación a otra elimina incógnitas sin cambiar las soluciones.',egg:'En el año 263, Liu Hui escribió un célebre comentario a los Nueve capítulos.',
  ex:[['Resuelve x + y = 7, x − y = 1. ¿Cuánto vale x?','4','Al sumar: 2x = 8.'],['En 2x + y = 5, 4x + 3y = 11, resta 2 veces la primera a la segunda. ¿Cuánto vale y?','1','Queda y = 1.'],['x + y = 2 y 2x + 2y = 5 tiene…','ninguna solución','Rectas paralelas distintas.',['una solución','dos soluciones','infinitas soluciones']],['¿Qué operación conserva las soluciones?','sumar a una fila un múltiplo de otra','Es reversible.',['multiplicar una fila por 0','borrar una fila cualquiera','elevar una fila al cuadrado']]],
  bx:[['3x = 12. x =','4','12 / 3 = 4.'],['x + 2y = 8, y = 3. x =','2','8 − 6.'],['x + y = 10, x − y = 4. y =','3','2y = 6.'],['Pivotes no nulos de una matriz 3×3 invertible:','3','Uno por columna.']]},
 {id:'al-espacios',title:'Vectores y espacios',icon:'📐',color:'#1cb0f6',dark:'#1487c0',place:'Stettin, Prusia, 1844',boss:'Sombra sin Dimensión',
  people:[['Hermann Grassmann',['En 1844 publiqué la Ausdehnungslehre, una teoría de la extensión en cualquier número de dimensiones.','Enseñaba en escuelas de Stettin y mi obra tardó décadas en ser reconocida.']]],
  idea:'Un espacio se genera con combinaciones lineales; una base lo hace sin vectores sobrantes.',egg:'Grassmann también fue un destacado estudioso del sánscrito.',
  ex:[['2(1, 3) + (4, −1) =','(6,5)','Componente a componente.'],['¿Cuál es la dimensión de R³?','3','Una base tiene tres vectores.'],['(1, 2) y (2, 4) son…','linealmente dependientes','El segundo es el doble del primero.',['linealmente independientes','perpendiculares','una base de R²']],['¿Cuál es un subespacio de R²?','la recta y = 2x','Pasa por el origen y es cerrada.',['la recta y = x + 1','el primer cuadrante','el círculo unitario']]],
  bx:[['Rango de [[1,2],[2,4]]:','1','Una fila independiente.'],['(1,2) · (3,4) =','11','3 + 8.'],['Una matriz 3×5 de rango 3 tiene núcleo de dimensión…','2','5 − 3.'],['Norma de (6, 8):','10','√100 = 10.']]},
 {id:'al-propios',title:'Valores y vectores propios',icon:'🌀',color:'#ff9600',dark:'#cc7800',place:'París, 1829',boss:'Espectro Giratorio',
  people:[['Augustin-Louis Cauchy',['En 1829 estudié ecuaciones que surgen al analizar formas cuadráticas.','Demostré que una matriz simétrica real, como hoy la llamamos, tiene valores propios reales.']]],
  idea:'Un vector propio conserva su línea al aplicar la matriz: Av = λv.',egg:'El prefijo alemán eigen significa «propio»; Hilbert popularizó Eigenwert hacia 1904.',
  ex:[['Mayor valor propio de [[2,0],[0,5]]:','5','En una diagonal están en la diagonal.'],['Si Av = 3v, A²v es…','9v','A(3v) = 9v.',['3v','6v','v']],['La traza de [[4,1],[2,3]] es la suma de sus valores propios. Vale…','7','4 + 3.'],['Para [[2,1],[1,2]], un vector propio es…','(1,1)','A(1,1) = (3,3).',['(1,0)','(0,1)','(2,1)']]],
  bx:[['det [[3,1],[0,2]] =','6','3 · 2 = 6.'],['Menor valor propio de [[2,1],[1,2]]:','1','λ = 1 y 3.'],['Si λ = 0 es valor propio, el determinante es…','0','Producto de valores propios.'],['Valor propio de la identidad:','1','Iv = v.']]}
];
const Q=([q,a,why,bad])=>{if(!bad)return {t:'type',q,a:[a],ph:'Respuesta',why};const o=[a,...bad].sort(()=>Math.random()-.5);return {t:'mc',q,o,a:o.indexOf(a),why}};
LA.forEach((s,i)=>{lessons[`al${i+1}`]=s.ex.map(Q);lessons[`boss-al${i+1}`]=s.bx.map(Q)});

// Un paisaje propio por sección, ligado al lugar de su personaje.
const hall=(g,x,y,m,wall,roof,tiers)=>{box(g,x,y,12,12,wall,m);for(let i=0;i<tiers;i++)box(g,x,y-12-i*3,i?12-i*3:14,3,roof,m);g.fillStyle='#f4d58a';g.fillRect(x-7,y-7,3,4);g.fillRect(x+4,y-6,3,4)};
const SCENES={
 'al-sistemas':{ground:[C.yellow,C.yellow2],field:[C.millet,C.yellow],road:[C.road,C.road2],sky:['#e8b77a','#f7e3bd'],far:{kind:'hills',c:'#9b7a4c',c2:'#b8965f'},house:[C.red,C.tile,2],
  extra:(g,x,y,m)=>{box(g,x,y,10,4,C.wood,m);for(let i=0;i<5;i++)box(g,x-6+i*3,y-4,1,3,i%2?C.red:C.paper,m)}},
 'al-espacios':{ground:[C.green,C.green2],field:[C.green2,C.millet],road:[C.road,C.road2],sky:['#9fb4c6','#dde6ec'],far:{kind:'hills',c:'#5f7568',c2:'#7b9083'},house:[C.brick,C.slate,4],
  extra:(g,x,y,m)=>{box(g,x,y,8,3,C.wood,m);box(g,x,y-3,1,20,C.wood,m);box(g,x+4,y-12,5,9,C.paper,m)}},
 'al-propios':{ground:[C.snow,C.snow2],field:[C.green,C.green2],road:[C.road,C.road2],sky:['#8ea6cf','#e6e9f3'],far:{kind:'hills',c:'#6d7894',c2:'#8c96ae'},house:[C.stone,C.slate,3],
  extra:(g,x,y,m)=>{box(g,x,y,2,18,C.slate,m);box(g,x,y-18,3,4,C.millet,m)}}
};
export function installLinearWorlds(){
  LA.forEach((s,i)=>{const v=SCENES[s.id],p=s.people[0];
    FACTS[s.id]={n:s.place,c:'#ffd23f',t:[s.egg,s.idea]};
    BIOMES[s.id]={ground:v.ground,field:v.field,amb:[1,1,1],lanes:[{pal:v.road,anim:false,sp:.5,obj:(g,x,y,m)=>box(g,x,y,4,3,C.wood,m)}],
      scatter:r=>r<.06?'tree':r<.09?'lamp':null,
      landmarks:[{at:.18,side:-1,kind:'hall',bld:1,mk:28,fact:s.id},{at:.45,side:1,kind:'sage',talk:{n:p[0],c:'#ffd23f',t:p[1]}},{at:.72,side:-1,kind:'extra',talk:{n:'Secreto escondido',c:'#8fd3ff',t:[s.egg]}}],
      draw(g,k,x,y,m,t){if(k==='hall')hall(g,x,y,m,v.house[0],v.house[1],v.house[2]);else if(k==='sage')person(g,x,y,t,C.hair,i?C.coat:C.coat2,m);
        else if(k==='extra'||k==='lamp')v.extra(g,x,y,m);else if(k==='tree'){box(g,x,y,2,8,C.wood,m);box(g,x,y-8,7,9,i>1?C.snow:C.green,m)}},
      fx(){}};
    THEMES[s.id]={...THEMES.woolsthorpe,sky:v.sky,far:v.far,sights:[s.id],boss:{...THEMES.woolsthorpe.boss,name:s.boss,title:`Jefe final · ${s.place}`}};
  });
}
export const linearAlgebraModule={id:'algebra-lineal',name:'Álgebra Lineal',area:'Matemáticas',units:LA.map((s,i)=>({
  id:s.id,title:s.title,color:s.color,dark:s.dark,world:s.id,place:s.place,hero:s.people[0][0],note:s.idea,boss:{name:s.boss,title:'Jefe final'},
  nodes:[{id:s.id,icon:s.icon,title:s.title,kind:'lessons',lessons:[`al${i+1}`],intro:{lessonId:`${s.id}-cine`}},
    {id:`${s.id}-jefe`,icon:'👹',title:`Jefe final: ${s.boss}`,lessonId:`boss-al${i+1}`,kind:'boss'}]}))};
