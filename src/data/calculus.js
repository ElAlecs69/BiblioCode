// Módulo curricular compartible: Cálculo diferencial e integral.
// Sus unidades no constituyen por sí solas una carrera o programa educativo.
const L=(id,icon,title,p,k)=>({id,icon,title,kind:'lessons',lessons:Array.from({length:k},(_,i)=>p+(i+1))});
const R=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'real'});
const B=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'boss'});
// La cinemática se reproduce antes de abrir la primera lección de cada sección.
const withIntro=(node,lessonId)=>({...node,intro:{lessonId}});
import './exercises-calc.js';
import './bosses.js';

export const calculusModule={
  id:'calculo',name:'Cálculo diferencial e integral',area:'Matemáticas',
  units:[
    {id:'newton',title:'Derivadas: la pendiente',color:'#1cb0f6',dark:'#1899d6',
     world:'woolsthorpe',place:'Woolsthorpe, Inglaterra · 1666',hero:'Isaac Newton',note:'La peste cierra Cambridge y Newton vuelve a la granja familiar: ahí esboza sus fluxiones.',
     nodes:[withIntro({id:'n1',icon:'★',title:'La pendiente de una curva',lessonId:'derivadas-1'},'calculus-intro-newton'),L('n2','📏','Pendiente y razón de cambio','pe',4),R('n3','🛣️','Práctica: rampas y carreteras','real-rampa'),B('n4','👹','Jefe final: Gran Manzano','boss-newton')]},
    {id:'limite',title:'Límites: acercarse sin llegar',color:'#2b70c9',dark:'#1f5aa8',
     world:'woolsthorpe',boss:{name:'Manzano Infinitesimal',title:'Jefe final · Woolsthorpe'},place:'Woolsthorpe, Inglaterra · 1666',hero:'Isaac Newton',
     note:'Newton hablaba de «razones últimas» de cantidades que se desvanecen; el rigor llegó con Cauchy en 1821.',
     nodes:[withIntro(L('li','🎯','Límites y la definición de derivada','li',5),'calculus-intro-limite'),B('li9','👹','Jefe final: Manzano Infinitesimal','boss-limite')]},
    {id:'reglas',title:'Reglas de derivación',color:'#00cd9c',dark:'#00a97f',
     world:'woolsthorpe',boss:{name:'Manzano de las Potencias',title:'Jefe final · Woolsthorpe'},place:'Woolsthorpe, Inglaterra · 1666',hero:'Isaac Newton',
     note:'Con su generalización del binomio, Newton deriva potencias de todo tipo.',
     nodes:[withIntro(L('re','⚙','Potencia, sumas y tangentes','po',4),'calculus-intro-reglas'),R('re5','🟩','Práctica: el terreno que crece','real-area'),B('re9','👹','Jefe final: Manzano de las Potencias','boss-reglas')]},
    {id:'extremos',title:'Movimiento y extremos',color:'#ff4b4b',dark:'#d33131',
     world:'woolsthorpe',boss:{name:'Manzano Cumbre',title:'Jefe final · Woolsthorpe'},place:'Woolsthorpe y Cambridge, Inglaterra · 1666–1687',hero:'Isaac Newton',
     note:'Velocidad, aceleración y máximos: las ideas que luego sostienen los Principia.',
     nodes:[withIntro(L('ex','🚀','Velocidad, extremos y optimización','mo',5),'calculus-intro-extremos'),B('ex9','👹','Jefe final: Manzano Cumbre','boss-extremos')]},
    {id:'leibniz',title:'Notación y diferenciales',color:'#ce82ff',dark:'#a559d9',
     world:'paris',place:'París · 1675',hero:'G. W. Leibniz',note:'Con Huygens como guía, fija la notación ∫ y dy/dx.',
     nodes:[withIntro(L('l1','🔬','Diferenciales y dy/dx','di',4),'calculus-intro-leibniz'),B('l9','👹','Jefe final: Gárgola Gigante','boss-leibniz')]},
    {id:'cadena',title:'Cadena y producto',color:'#ff86d0',dark:'#d95fae',
     world:'paris',boss:{name:'Gárgola Encadenada',title:'Jefe final · París'},place:'París · 1675',hero:'G. W. Leibniz',note:'La notación de Leibniz hace casi evidente la regla de la cadena.',
     nodes:[withIntro(L('ca','⛓️','Regla de la cadena','ca',3),'calculus-intro-cadena'),L('pr','✖️','Regla del producto','pr',2),R('ca7','🚲','Práctica: la bicicleta','real-bici'),B('ca9','👹','Jefe final: Gárgola Encadenada','boss-cadena')]},
    {id:'integral',title:'La integral y el teorema fundamental',color:'#7c5cff',dark:'#5c3fd1',
     world:'paris',boss:{name:'Gárgola del Área',title:'Jefe final · París'},place:'París · 1675',hero:'G. W. Leibniz',note:'El 29 de octubre de 1675 Leibniz escribe por primera vez el signo ∫.',
     nodes:[withIntro(L('in','∫','Acumular, área y teorema fundamental','in',5),'calculus-intro-integral'),R('in7','🏊','Práctica: la piscina','real-piscina'),B('in9','👹','Jefe final: Gárgola del Área','boss-integral')]}
  ]
};
