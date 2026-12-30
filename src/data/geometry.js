// Módulo curricular compartible: Geometría Analítica (Unidad 4 de Ingeniería en Computación).
// Referencias: UNAM Facultad de Ingeniería, asignatura 1102 (temario); MIT 18.02SC (vectores, rectas, planos y curvas paramétricas).
// Ver docs/curriculo-unidad-4.md.
import {lessons} from './exercises.js';
import {GA} from './geometry-content.js';
const M=(q,ok,bad,why)=>{const o=[ok,...bad].sort(()=>Math.random()-.5);return {t:'mc',q,o,a:o.indexOf(ok),why}};
const T=(q,a,ph,why)=>({t:'type',q,a,ph,why});
Object.assign(lessons,{
ga1:[T('Punto medio de (2, −4) y (6, 8). Escríbelo como (x,y).',['(4,2)'],'Ej: (1,3)','Se promedia cada coordenada.'),
 T('Distancia del origen al punto (2, 3, 6).',['7'],'Ej: 5','√(4+9+36) = 7.'),
 M('La ecuación x = 3 en el espacio representa…','un plano',['un punto','una recta','una esfera'],'y y z quedan libres.'),
 M('El lugar geométrico de los puntos que equidistan de A y B en el plano es…','la mediatriz de AB',['una circunferencia','la recta AB','una parábola'],'Es la definición de mediatriz.')],
ga2:[T('(r, θ) = (2, 90°) en coordenadas cartesianas. Escribe (x,y).',['(0,2)'],'Ej: (1,0)','x = r cos θ, y = r sen θ.'),
 M('El punto cartesiano (1, 1) en polares es…','(√2, 45°)',['(1, 45°)','(2, 45°)','(√2, 90°)'],'r = √2 y tan θ = 1.'),
 M('La curva r = 4 es…','una circunferencia de radio 4',['una recta','una espiral','una rosa'],'r constante y θ libre.'),
 T('¿Cuántos pétalos tiene r = cos(3θ)?',['3'],'Ej: 4','Con n impar la rosa tiene n pétalos.')],
ga3:[T('(1, 2, 3) · (4, −5, 6) =',['12','+12'],'Ej: 8','4 − 10 + 18 = 12.'),
 T('Magnitud de (3, 4, 12).',['13'],'Ej: 5','√169 = 13.'),
 M('Dos vectores no nulos con producto punto 0 son…','perpendiculares',['paralelos','iguales','opuestos'],'u·v = |u||v| cos θ.'),
 M('i × j es igual a…','k',['−k','0','1'],'Regla de la mano derecha.')],
ga4:[M('Plano con normal (2, 1, −1) que pasa por (1, 0, 0):','2x + y − z = 2',['2x + y − z = 0','x = 1','2x + y + z = 2'],'n · (P − P₀) = 0.'),
 T('Recta P = (1,2,3) + t(2,0,−1). Punto para t = 2, como (x,y,z).',['(5,2,1)'],'Ej: (1,1,1)','Se sustituye t = 2.'),
 T('Distancia del origen al plano x + 2y + 2z = 9.',['3'],'Ej: 2','|−9| / √(1+4+4) = 3.'),
 M('Una recta es paralela a un plano (o está en él) si su dirección d y la normal n cumplen…','d · n = 0',['d × n = 0','d = n','|d| = |n|'],'d debe ser perpendicular a n.')],
ga5:[M('r(t) = (cos t, sen t, t) describe…','una hélice',['una circunferencia','una recta','una esfera'],'Gira en xy mientras sube en z.'),
 M('La rapidez de la hélice (cos t, sen t, t) es…','√2',['1','2','t'],'|(−sen t, cos t, 1)| = √2.'),
 M('Si r(t) = (t, t², 0), el vector tangente en t = 1 es…','(1, 2, 0)',['(1, 1, 0)','(0, 2, 0)','(2, 1, 0)'],'r′(t) = (1, 2t, 0).'),
 M('La proyección de la hélice sobre el plano xy es…','una circunferencia',['una hélice','una recta','una parábola'],'Se elimina z y queda x² + y² = 1.')],
ga6:[T('Radio de la esfera x² + y² + z² = 25.',['5'],'Ej: 3','r² = 25.'),
 M('En el espacio, x² + y² = 4 es…','un cilindro',['una circunferencia','una esfera','un cono'],'z queda libre.'),
 M('z = x² − y² es un…','paraboloide hiperbólico',['paraboloide elíptico','elipsoide','cono'],'Tiene forma de silla de montar.'),
 M('x² + y² − z² = 1 es un…','hiperboloide de un manto',['hiperboloide de dos mantos','cono','elipsoide'],'Un solo signo negativo y lado derecho positivo.')]
});
GA.forEach((s,i)=>{lessons[`boss-ga${i+1}`]=s.bosses.map(([q,a,why])=>T(q,[a],'Número',why))});
const U=(id,icon,title,world,place,hero,note,color,dark,lessonId)=>({id,title,color,dark,world,place,hero,note,
  boss:{name:GA.find(s=>s.id===id).boss,title:'Jefe final'},
  nodes:[{id,icon,title,kind:'lessons',lessons:[lessonId],intro:{lessonId:`${id}-cine`}},
    {id:`${id}-jefe`,icon:'👹',title:`Jefe final: ${GA.find(s=>s.id===id).boss}`,lessonId:`boss-${lessonId}`,kind:'boss'}]});
export const geometryModule={id:'geometria-analitica',name:'Geometría Analítica',area:'Matemáticas',units:[
  U('ga-intro','📍','Coordenadas y lugares geométricos','ga-intro','París, Francia · s. XVII','René Descartes','La Géométrie (1637) une el álgebra con la geometría.','#2a9d8f','#1f766c','ga1'),
  U('ga-polar','🌀','Curvas en el plano polar','ga-polar','Alejandría, Egipto','Hiparco','Hiparco usó cuerdas y coordenadas en astronomía.','#e07a2f','#b35f21','ga2'),
  U('ga-vectores','➡️','Álgebra vectorial','ga-vectores','Gotinga, Alemania','Hermann Grassmann','Grassmann publicó su teoría de la extensión en 1844.','#4c8bf5','#3569c9','ga3'),
  U('ga-rectas','📐','La recta y el plano','ga-rectas','París, Francia','Gaspard Monge','Monge impulsó la geometría descriptiva.','#8e6bd8','#6f4fb5','ga4'),
  U('ga-curvas','➰','Curvas en el espacio','ga-curvas','Gotinga, Alemania','Carl F. Gauss','Gauss estudió la curvatura de superficies.','#d64550','#a9343e','ga5'),
  U('ga-superficies','🌐','Superficies','ga-superficies','Alejandría, Egipto','Apolonio de Perga','Apolonio sistematizó las secciones cónicas.','#5a8f3c','#44702c','ga6')
]};
