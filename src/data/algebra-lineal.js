// Etapa 2 · Álgebra Lineal. Secuencia basada en MIT 18.06 (Strang): sistemas y eliminación → espacios → valores propios.
// Los diálogos en primera persona son recreaciones didácticas, no citas textuales.
import {lessons} from './exercises.js';
import {BIOMES} from '../world/biomes.js';
import {THEMES} from '../game/themes.js';
import {FACTS} from '../game/facts.js';
import {box,palette} from '../world/iso.js';
import {person} from '../world/char.js';
import {SCENES,draw} from '../world/linear-scenes.js';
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
// Resto del temario (MIT 18.06): matrices, ortogonalidad, determinantes, SVD y transformaciones.
const S=(id,title,icon,place,boss,who,says,idea,egg,ex,bx)=>({id,title,icon,color:'#ce82ff',dark:'#a568cc',place,boss,people:[[who,says]],idea,egg,ex,bx});
LA.push(
 S('al-matrices','Matrices, inversas y LU','🔲','Londres, 1858','Cerrajero de la Inversa','Arthur Cayley',['En 1858 publiqué una memoria que trata las matrices como objetos que se suman y multiplican.'],'El producto de matrices compone transformaciones y no suele conmutar.','Cayley ejerció como abogado mientras publicaba matemáticas.',
  [['Producto de una 2×3 por una 3×4: ¿qué tamaño tiene?','2×4','Quedan filas de la primera y columnas de la segunda.',['3×3','4×2','2×3']],['(AB)⁻¹ es igual a…','B⁻¹A⁻¹','Se deshace en orden inverso.',['A⁻¹B⁻¹','AB','BA']],['Entrada (1,1) de [[1,2],[3,4]]·[[5,6],[7,8]]:','19','1·5 + 2·7 = 19.'],['En A = LU sin intercambios, U es…','triangular superior','Es el resultado de eliminar.',['triangular inferior','la identidad','siempre diagonal']]],
  [['A = [[2,0],[0,4]]. Entrada (2,2) de A⁻¹:','1/4','Es el recíproco de 4.',['4','2','1/2']],['(Aᵀ)ᵀ es…','A','Transponer dos veces regresa.',['Aᵀ','A⁻¹','I']],['Traza de la identidad 5×5:','5','Cinco unos.']]),
 S('al-ortogonal','Ortogonalidad y mínimos cuadrados','📏','Göttingen, Alemania','Ruido Indomable','Carl Friedrich Gauss',['En 1809 publiqué el método de mínimos cuadrados aplicado a órbitas.','Legendre lo había publicado en 1805.'],'La proyección deja un error perpendicular al subespacio.','Gauss ayudó a predecir dónde reaparecería Ceres.',
  [['¿Son ortogonales (2,1) y (−1,2)?','sí','Su producto punto es cero.',['no','solo si se normalizan','solo en R³']],['Proyección de (3,4) sobre el eje x: ¿primera coordenada?','3','Se conserva x.'],['Las ecuaciones normales son…','AᵀAx = Aᵀb','El error es ortogonal a las columnas.',['Ax = 0','AAᵀx = b','Aᵀx = b']],['Mejor constante para los datos 2, 4 y 9:','5','Es el promedio.']],
  [['Norma de (2,3,6):','7','La raíz de 49 es 7.'],['Gram-Schmidt produce vectores…','ortonormales','Son unitarios y perpendiculares.',['dependientes','nulos','paralelos']],['Si Q es ortogonal, QᵀQ es…','I','Sus columnas son ortonormales.',['Q','0','2Q']]]),
 S('al-det','Determinantes','🔢','Edo, Japón, 1683','Señor del Volumen Nulo','Seki Takakazu',['En 1683 escribí un método con ideas de determinante para eliminar incógnitas.'],'El determinante mide el factor de área o volumen; si es cero no hay inversa.','Leibniz llegó a ideas afines en Europa en la misma época.',
  [['det [[5,2],[3,4]] =','14','20 − 6 = 14.'],['Al intercambiar dos filas el determinante…','cambia de signo','Cambia la orientación.',['no cambia','se duplica','se vuelve cero']],['det de una triangular con diagonal 2, 3, 4:','24','Producto de la diagonal.'],['Si det A = 4, det A⁻¹ es…','1/4','Es el recíproco.',['4','−4','1/2']]],
  [['det [[1,2],[2,4]] =','0','Filas dependientes.'],['det(AB) es…','det A · det B','El determinante es multiplicativo.',['det A + det B','det A − det B','siempre 1']],['det de la identidad 3×3:','1','No cambia el volumen.']]),
 S('al-svd','Descomposición en valores singulares','🧩','Italia, 1873','Compresor Implacable','Eugenio Beltrami',['En 1873 estudié cómo reducir formas bilineales a una forma diagonal.'],'Toda matriz real es UΣVᵀ: rotar, escalar y rotar, admitiendo reflexiones.','Camille Jordan llegó de forma independiente en 1874.',
  [['Los valores singulares son siempre…','no negativos','Son raíces de valores propios de AᵀA.',['negativos','complejos','enteros']],['Mayor valor singular de [[3,0],[0,−5]]:','5','Se toma el valor absoluto.'],['El número de valores singulares no nulos es…','el rango','Cuentan direcciones independientes.',['la traza','el determinante','el número de filas']],['Si AᵀA tiene valor propio 16, el valor singular es…','4','La raíz de 16 es 4.']],
  [['En A = UΣVᵀ, Σ es…','diagonal rectangular','Contiene los valores singulares.',['ortogonal','simétrica y llena','siempre la identidad']],['Valor singular no nulo de [[3],[4]]:','5','Es la norma de la columna.'],['La mejor aproximación de rango 1 usa…','el mayor valor singular','Teorema de Eckart-Young.',['el menor valor singular','la diagonal de A','la primera fila']]]),
 S('al-transform','Transformaciones lineales','🔁','Turín, 1888','Deformador de Planos','Giuseppe Peano',['En 1888 di una formulación axiomática de los sistemas lineales.'],'T es lineal si conserva sumas y múltiplos; en una base es una matriz.','Peano también propuso axiomas para los números naturales.',
  [['¿Cuál es lineal?','T(x) = 3x','Conserva sumas y múltiplos.',['T(x) = x + 1','T(x) = x²','T(x) = |x|']],['Una transformación lineal envía el vector cero a…','el vector cero','T(0·v) = 0·T(v).',['cualquier vector','el vector unitario','su inverso']],['Rotar 90° antihorario (1,0) da…','(0,1)','Pasa al eje y.',['(1,0)','(−1,0)','(0,−1)']],['T: R⁵→R³ de rango 3. Dimensión del núcleo:','2','5 − 3 = 2.']],
  [['Si T(x,y) = (2x,3y), det de su matriz:','6','2 · 3 = 6.'],['Cambiar de base conserva…','los valores propios','Matrices semejantes.',['todas las entradas','las columnas','la primera fila']],['La composición corresponde a…','multiplicar matrices','Se aplica una tras otra.',['sumarlas','transponerlas','invertirlas']]]));
const Q=([q,a,why,bad])=>{if(!bad)return {t:'type',q,a:[a],ph:'Respuesta',why};const o=[a,...bad].sort(()=>Math.random()-.5);return {t:'mc',q,o,a:o.indexOf(a),why}};
LA.forEach((s,i)=>{lessons[`al${i+1}`]=s.ex.map(Q);lessons[`boss-al${i+1}`]=s.bx.map(Q)});

export function installLinearWorlds(){
  LA.forEach((s,i)=>{const v=SCENES[s.id],p=s.people[0],d=draw(v);
    FACTS[s.id]={n:s.place,c:'#ffd23f',t:[s.egg,s.idea]};
    BIOMES[s.id]={ground:v.ground,field:v.field,amb:[1,1,1],region:v.region,lanes:[{pal:[d.road.road,d.road.road2],anim:false,sp:.5,obj:(g,x,y,m)=>box(g,x,y,4,3,d.road.wood,m)}],
      scatter:r=>r<.07?'tree':r<.095?'lamp':r<.102?'monument':null,
      landmarks:[{at:.18,side:-1,kind:'monument',bld:1,mk:48,fact:s.id},{at:.45,side:1,kind:'sage',talk:{n:p[0],c:'#ffd23f',t:p[1]}},{at:.72,side:-1,kind:'extra',talk:{n:'Secreto escondido',c:'#8fd3ff',t:[s.egg]}},{at:.88,side:1,kind:'monument'}],
      draw(g,k,x,y,m,t){if(k==='sage')person(g,x,y,t,C.hair,i%2?C.coat:C.coat2,m);else (d[k]||d.lamp)(g,x,y,m)},
      fx:v.fx};
    THEMES[s.id]={...THEMES.woolsthorpe,sky:v.sky,far:{kind:'hills',c:v.far[0],c2:v.far[1]},sights:[s.id],boss:{...THEMES.woolsthorpe.boss,name:s.boss,title:`Jefe final · ${s.place}`}};
  });
}
export const linearAlgebraModule={id:'algebra-lineal',name:'Álgebra Lineal',area:'Matemáticas',units:['al-sistemas','al-matrices','al-espacios','al-ortogonal','al-det','al-propios','al-svd','al-transform'].map(id=>{const i=LA.findIndex(x=>x.id===id),s=LA[i];return {
  id:s.id,title:s.title,color:s.color,dark:s.dark,world:s.id,place:s.place,hero:s.people[0][0],note:s.idea,boss:{name:s.boss,title:'Jefe final'},
  nodes:[{id:s.id,icon:s.icon,title:s.title,kind:'lessons',lessons:[`al${i+1}`],intro:{lessonId:`${s.id}-cine`}},
    {id:`${s.id}-jefe`,icon:'👹',title:`Jefe final: ${s.boss}`,lessonId:`boss-al${i+1}`,kind:'boss'}]}})};
