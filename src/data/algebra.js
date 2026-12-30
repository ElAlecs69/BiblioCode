// Módulo curricular compartible: Álgebra Superior (Unidad 2 de Ingeniería en Computación).
// Referencias: MIT 6.1200J, Stanford CS103, UNAM (Facultad de Ciencias: Álgebra Superior I y II; Facultad de Ingeniería: Álgebra).
// Ver docs/curriculo-unidades-1-y-2.md para la trazabilidad y las diferencias con Álgebra Lineal, que se desarrollará aparte.
const L=(id,icon,title,p,k)=>({id,icon,title,kind:'lessons',lessons:Array.from({length:k},(_,i)=>p+(i+1))});
const LS=(id,icon,title,lessons)=>({id,icon,title,kind:'lessons',lessons});
const R=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'real'});
const B=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'boss'});
const withIntro=(node,lessonId)=>({...node,intro:{lessonId}});
import './exercises-algebra.js';
import './bosses-ext.js';

export const algebraModule={
  id:'algebra-superior',name:'Álgebra Superior',area:'Matemáticas',
  units:[
    {id:'logica',title:'Lógica y demostración',color:'#4c8bf5',dark:'#3569c9',world:'alejandria',boss:{name:'Esfinge Axiomática',title:'Jefe final · Alejandría'},place:'Alejandría, Egipto · c. 300 a. C.',hero:'Euclides',
     note:'Los Elementos de Euclides ordenan la geometría con definiciones, axiomas y demostraciones; se sabe muy poco de su vida.',
     nodes:[withIntro(L('lo','🧩','Proposiciones y conectivos','lp',2),'algebra-intro-logica'),L('cu','∀','Cuantificadores','cu',2),L('dm','🏛️','Demostraciones','dm',2),R('lo7','🔌','Práctica: circuitos lógicos','real-circuito'),B('lo9','👹','Jefe final: Esfinge Axiomática','boss-logica')]},
    {id:'conjuntos',title:'Conjuntos, relaciones y funciones',color:'#8e6bd8',dark:'#6f4fb5',world:'gottingen-conjuntos',boss:{name:'Guardián del Infinito',title:'Jefe final · Gotinga'},place:'Gotinga, Alemania · c. 1900',hero:'David Hilbert',
     note:'Cantor funda la teoría de conjuntos en la década de 1870; Hilbert la defiende y la sitúa en el centro de la matemática.',
     nodes:[withIntro(L('cj','🔵','Conjuntos','cj',2),'algebra-intro-conjuntos'),L('rl','🔗','Relaciones y equivalencia','rl',2),L('fn','↦','Funciones','fn',2),L('cd','♾️','Cardinalidad','cd',1),R('cj9','#️⃣','Práctica: hash y palomar','real-hash'),B('cj10','👹','Jefe final: Guardián del Infinito','boss-conjuntos')]},
    {id:'induccion',title:'Inducción y recursión',color:'#e8a33d',dark:'#c2822a',world:'pascal',place:'París · 1654',hero:'Blaise Pascal',
     note:'Pascal escribe en 1654 su Traité du triangle arithmétique (impreso en 1665) y usa un argumento de inducción.',
     nodes:[withIntro(L('id','🁢','Inducción matemática','ind',2),'algebra-intro-induccion'),LS('ir','🔄','Inducción fuerte y recursión',['ind3']),R('id7','🗼','Práctica: las torres de Hanoi','real-hanoi'),B('id9','👹','Jefe final: Gran Dado Fatal','boss-induccion')]},
    {id:'combinatoria',title:'Conteo y combinatoria',color:'#2eb872',dark:'#228f58',world:'pascal',boss:{name:'Dado de Fermat',title:'Jefe final · París'},place:'París · 1654',hero:'Pascal y Fermat',
     note:'En 1654 Pascal y Fermat se escriben sobre cómo repartir las apuestas de un juego interrumpido.',
     nodes:[withIntro(L('ct','✖️','Reglas de conteo','ct',2),'algebra-intro-combinatoria'),L('bn','🔺','Combinaciones y binomio','bn',2),L('pg','🕊️','Inclusión–exclusión y palomar','pg',1),R('ct7','🔐','Práctica: contraseñas','real-password'),B('ct9','👹','Jefe final: Dado de Fermat','boss-combinatoria')]},
    {id:'divisibilidad',title:'Divisibilidad y números primos',color:'#d9534f',dark:'#b03a37',world:'alejandria',boss:{name:'Esfinge de los Primos',title:'Jefe final · Alejandría'},place:'Alejandría, Egipto · c. 300 a. C.',hero:'Euclides',
     note:'En el Libro VII de los Elementos aparece el algoritmo de Euclides y en el IX la infinitud de los primos.',
     nodes:[withIntro(L('dz','➗','Divisibilidad y mcd','dz',2),'algebra-intro-divisibilidad'),L('eu','🔁','Algoritmo de Euclides y Bézout','eu',1),L('pm','🔢','Números primos','pm',1),B('dz9','👹','Jefe final: Esfinge de los Primos','boss-divisibilidad')]},
    {id:'modular',title:'Aritmética modular y criptografía',color:'#7c5cff',dark:'#5c3fd1',world:'gottingen',boss:{name:'Guardián del Módulo',title:'Jefe final · Gotinga'},place:'Gotinga, Alemania · 1801–1855',hero:'Carl F. Gauss',
     note:'Gauss publica en 1801 las Disquisitiones Arithmeticae e introduce la notación de congruencias.',
     nodes:[withIntro(L('cg','🕒','Congruencias','cg',2),'algebra-intro-modular'),L('iv','↩️','Inversos modulares','iv',1),L('rs','🔐','Fermat y RSA','rs',1),R('cg7','✉️','Práctica: cifrados','real-cifrado'),B('cg9','👹','Jefe final: Guardián del Módulo','boss-modular')]},
    {id:'complejos',title:'Números complejos',color:'#ff86d0',dark:'#d95fae',world:'gottingen-complejos',boss:{name:'Guardián Imaginario',title:'Jefe final · Gotinga'},place:'Gotinga, Alemania · 1831',hero:'Carl F. Gauss',
     note:'En 1831 Gauss presenta los números complejos como puntos del plano y populariza el término «complejo».',
     nodes:[withIntro(L('cx','𝑖','Operaciones con complejos','cx',2),'algebra-intro-complejos'),LS('cp','🧭','Forma polar y De Moivre',['cx3']),B('cx9','👹','Jefe final: Guardián Imaginario','boss-complejos')]},
    {id:'polinomios',title:'Polinomios y ecuaciones',color:'#00b4a2',dark:'#008f80',world:'bagdad',place:'Bagdad, Irak · c. 820',hero:'Al-Juarismi',
     note:'Al-Juarismi escribe en la Casa de la Sabiduría su libro sobre al-jabr, origen de la palabra «álgebra».',
     nodes:[withIntro(L('pl','𝑥²','Polinomios y raíces','pl',2),'algebra-intro-polinomios'),LS('pf','🧮','Factorización y ecuaciones',['pl3']),R('pl7','📐','Práctica: completar el cuadrado','real-cuadrado'),B('pl9','👹','Jefe final: Genio de las Ecuaciones','boss-polinomios')]},
    {id:'matrices',title:'Sistemas lineales y matrices',color:'#5b8def',dark:'#3f6dc9',world:'gottingen-matrices',boss:{name:'Guardián Matricial',title:'Jefe final · Gotinga'},place:'Gotinga, Alemania · 1809',hero:'Carl F. Gauss',
     note:'Gauss usó la eliminación en 1809 en astronomía; un método equivalente ya aparece en los Nueve capítulos chinos.',
     nodes:[withIntro(L('mx','🧱','Sistemas y eliminación','mx',2),'algebra-intro-matrices'),LS('mm','▦','Matrices y determinantes',['mx3']),B('mx9','👹','Jefe final: Guardián Matricial','boss-matrices')]}
  ]
};
