// Módulo de Programación I (Unidad 6).
import {lessons} from './exercises.js';
import {PROG} from './programming-content.js';
const Q=([q,a,why,bad])=>{if(!bad)return {t:'type',q,a:[a],ph:'Respuesta',why};const o=[a,...bad].sort(()=>Math.random()-.5);return {t:'mc',q,o,a:o.indexOf(a),why}};
PROG.forEach((s,i)=>{lessons[`prog${i+1}`]=s.ex.map(Q);lessons[`boss-pr${i+1}`]=s.bx.map(Q)});
// Retos de código: se resuelven en cualquier lenguaje; se califica la salida.
// Cada ejercicio con datos se prueba con entradas al azar: imprimir un resultado fijo no basta.
const n=(a,b)=>a+Math.floor(Math.random()*(b-a+1)),list=(k=5)=>Array.from({length:k},()=>n(1,90));
const range=k=>Array.from({length:k},(_,i)=>i+1);
const T=(q,make)=>{
  const cases=Array.from({length:3},()=>{const [input,out]=make();return [input.join('\n')+'\n',String(out)]});
  return [`${q} Datos: ${cases[0][0].trim().split('\n').join(', ')}.`,cases];
};
const CODE=[
 [['Muestra: Hola, mundo','Hola, mundo'],['Muestra en tres líneas los pasos: entrada, proceso, salida','entrada\nproceso\nsalida'],T('Lee dos enteros (uno por línea) y muestra su suma.',()=>{const a=n(2,500),b=n(2,500);return [[a,b],a+b]})],
 [T('Lee dos enteros y muestra su producto.',()=>{const a=n(3,40),b=n(3,40);return [[a,b],a*b]}),T('Lee dos enteros a y b y muestra el cociente entero de a entre b.',()=>{const a=n(20,500),b=n(2,9);return [[a,b],Math.floor(a/b)]}),T('Lee dos enteros a y b y muestra el residuo de a entre b.',()=>{const a=n(20,500),b=n(2,9);return [[a,b],a%b]})],
 [T('Lee un entero y muestra par o impar.',()=>{const a=n(1,400)*2+n(0,1);return [[a],a%2?'impar':'par']}),T('Lee tres enteros y muestra el mayor.',()=>{const v=list(3);return [v,Math.max(...v)]}),T('Lee una nota entera de 0 a 10 y muestra aprobado si es al menos 6; si no, reprobado.',()=>{const a=n(0,10);return [[a],a>=6?'aprobado':'reprobado']})],
 [T('Lee n y muestra del 1 al n, uno por línea.',()=>{const k=n(4,12);return [[k],range(k).join('\n')]}),T('Lee n y muestra la suma del 1 al n.',()=>{const k=n(20,900);return [[k],k*(k+1)/2]}),T('Lee n y muestra n factorial.',()=>{const k=n(3,10);return [[k],range(k).reduce((p,x)=>p*x)]})],
 [T('Escribe una función cuadrado; lee x y muestra cuadrado(x).',()=>{const a=n(5,300);return [[a],a*a]}),T('Escribe una función recursiva factorial; lee n y muestra factorial(n).',()=>{const k=n(3,10);return [[k],range(k).reduce((p,x)=>p*x)]}),T('Escribe una función máximo; lee dos enteros y muestra el mayor.',()=>{const v=list(2);return [v,Math.max(...v)]})],
 [T('Lee 5 enteros (uno por línea), guárdalos en un arreglo y muestra su suma.',()=>{const v=list();return [v,v.reduce((a,b)=>a+b)]}),T('Lee 5 enteros, guárdalos en un arreglo y muestra el mayor.',()=>{const v=list();return [v,Math.max(...v)]}),T('Lee una palabra y muéstrala al revés.',()=>{const w=Array.from({length:n(5,9)},()=>String.fromCharCode(n(97,122))).join('');return [[w],[...w].reverse().join('')]})]
];
CODE.forEach((list,i)=>{lessons[`code-pr${i+1}`]=list.map(([q,expect],k)=>Array.isArray(expect)?{t:'code',id:`pr${i+1}-v2-${k}`,q,cases:expect,expect:'CASOS_SUPERADOS',why:'Tu programa funcionó con datos distintos.'}:{t:'code',id:`pr${i+1}-${k}`,q,expect,why:'La salida coincide con la esperada.'})});
// En la sección 1 la práctica va primero para elegir el lenguaje al empezar la unidad.
const withCode=(i,[theory,boss])=>{const code={id:`${PROG[i].id}-codigo`,icon:'💻',title:i?'Práctica de código':'Elige tu lenguaje',kind:'lessons',lessons:[`code-pr${i+1}`]};
  if(i)return [theory,code,boss];const {intro,...rest}=theory;return [{...code,intro},rest,boss]};
export const programmingModule={id:'programacion-1',name:'Programación I',area:'Computación',units:PROG.map((s,i)=>({
  id:s.id,title:s.title,color:s.color,dark:s.color,world:s.id,place:s.place,hero:s.people[0][0],note:s.idea,boss:{name:s.boss,title:'Jefe final'},
  nodes:withCode(i,[{id:s.id,icon:s.icon,title:s.title,kind:'lessons',lessons:[`prog${i+1}`],intro:{lessonId:`${s.id}-cine`}},
    {id:`${s.id}-jefe`,icon:'👹',title:`Jefe final: ${s.boss}`,lessonId:`boss-pr${i+1}`,kind:'boss'}])}))};
