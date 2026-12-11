// Módulos matemáticos que pueden reutilizarse en más de un programa educativo.
// Los nodos y sus ejercicios se conservan con los mismos identificadores para no perder progreso.
import './exercises-ing.js';
import './bosses.js';

const I=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'intro'});
const L=(id,icon,title,p,k)=>({id,icon,title,kind:'lessons',lessons:Array.from({length:k},(_,i)=>p+(i+1))});
const R=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'real'});
const B=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'boss'});

// Módulo de iniciación: se asigna al programa Preescolar.
const countingUnit={
  id:'conteo',title:'Sentido numérico y conteo',color:'#ff9600',dark:'#cc7800',
  world:'ishango',place:'Ishango, lago Eduardo (RD Congo) · hace ~20 000 años',hero:'Los talladores de Ishango',
  note:'Pescadores de la Edad de Piedra tallan marcas en un hueso: una de las huellas más antiguas de contar.',
  nodes:[I('c0','🎬','Introducción: el origen de contar','conteo-intro'),
    L('c1','🦴','Sentido numérico','sn',4),
    R('c2','🐟','Práctica: reparte la pesca','real-pesca'),
    L('c3','🌙','Marcas, saltos y paridad','mc',4),
    R('c4','🌕','Práctica: el hueso-calendario','real-luna'),
    B('c5','👹','Jefe final: Rey Hipopótamo','boss-conteo')]
};
export const countingModule={
  id:'conteo',name:'Conteo y sentido numérico',area:'Matemáticas',units:[countingUnit]
};

// Módulo de sistemas de numeración históricos. Su destino inicial es Primaria;
// solo se compartirá con un programa superior si su plan oficial lo requiere.
const urukUnit={
  id:'uruk',title:'Fichas y números escritos',color:'#58cc02',dark:'#58a700',
  world:'uruk',place:'Uruk, Mesopotamia (Irak actual) · hacia 3300 a. C.',hero:'Los contables de Uruk',
  note:'Las cuentas de grano y ovejas pasan de las fichas de arcilla a las tablillas: nacen los números escritos.',
  nodes:[I('u0','🎬','Introducción: de las fichas a la escritura','uruk-intro'),
    L('u1','🏺','Fichas, sobres y abstracción','fa',4),
    R('u2','🌾','Práctica: el granero del templo','real-granero'),
    R('u3','📜','Práctica: la tablilla de cuentas','real-tablilla'),
    B('u4','👹','Jefe final: Coloso de Arcilla','boss-uruk')]
};
const placeValueUnit={
  id:'valor',title:'Valor posicional y el cero',color:'#ffc800',dark:'#d4a600',
  world:'uruk',sights:['stele','whitetemple','wall'],boss:{name:'Coloso de la Tablilla',title:'Jefe final · Babilonia'},
  place:'Mesopotamia (Irak actual) · hacia 1800 a. C.',hero:'Los escribas de Babilonia',
  note:'Los escribas usan un sistema posicional en base 60: el mismo signo vale distinto según su lugar.',
  nodes:[L('v1','🔟','Decenas, lugares y el cero','dv',6),
    R('v2','⏱️','Práctica: la hora en base 60','real-hora'),
    B('v3','👹','Jefe final: Coloso de la Tablilla','boss-valor')]
};
export const numberSystemsModule={
  id:'sistemas-numeracion',name:'Sistemas de numeración',area:'Matemáticas',units:[urukUnit,placeValueUnit]
};
