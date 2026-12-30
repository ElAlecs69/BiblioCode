// Módulo curricular compartible: Cálculo diferencial e integral.
// Sus unidades no constituyen por sí solas una carrera o programa educativo.
const L=(id,icon,title,p,k)=>({id,icon,title,kind:'lessons',lessons:Array.from({length:k},(_,i)=>p+(i+1))});
const R=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'real'});
const B=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'boss'});
// La cinemática se reproduce antes de abrir la primera lección de cada sección.
const withIntro=(node,lessonId)=>({...node,intro:{lessonId}});
import './exercises-calc.js';
import './bosses.js';
import './exercises-calc2.js';
import './bosses-ext.js';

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
    ,
    // ── Secciones 8–14: completan Cálculo según MIT 18.01/18.02 (ver docs/curriculo-unidades-1-y-2.md) ──
    {id:'cociente',title:'Cociente, implícita y razones relacionadas',color:'#f2994a',dark:'#c97a30',
     world:'paris',boss:{name:'Gárgola Fraccionaria',title:'Jefe final · París'},place:'París · 1672–1684',hero:'G. W. Leibniz',
     note:'Leibniz desarrolló su cálculo en París y lo publicó en 1684 en Acta Eruditorum, con reglas para productos y cocientes.',
     nodes:[withIntro(L('co','➗','Regla del cociente','cq',2),'calculus-intro-cociente'),L('ei','🔗','Derivación implícita','ei',2),L('rr','🪜','Razones relacionadas','rr',2),R('co7','🪜','Práctica: la escalera que resbala','real-escalera'),B('co9','👹','Jefe final: Gárgola Fraccionaria','boss-cociente')]},
    {id:'trascendentes',title:'Exponencial, logaritmo y trigonometría',color:'#e8556d',dark:'#bf3d54',
     world:'basilea',place:'Basilea, Suiza · 1683–1748',hero:'Jacob Bernoulli y Leonhard Euler',
     note:'Bernoulli descubre e en 1683 con el interés compuesto; Euler publica en 1748 su Introductio in analysin infinitorum.',
     nodes:[withIntro(L('te','🌱','Exponencial y logaritmo','te',3),'calculus-intro-trascendentes'),L('tg','〰️','Funciones trigonométricas','tg',2),R('te7','💰','Práctica: interés compuesto','real-interes'),B('te9','👹','Jefe final: Coloso Exponencial','boss-trascendentes')]},
    {id:'forma',title:'Forma de la gráfica y L’Hôpital',color:'#d9534f',dark:'#b03a37',
     world:'basilea',boss:{name:'Coloso Indeterminado',title:'Jefe final · Basilea'},place:'Basilea, Suiza · 1691–1696',hero:'Johann Bernoulli',
     note:'Johann Bernoulli enseñó cálculo a L’Hôpital en 1691–1692; la regla se imprimió en el libro de L’Hôpital de 1696.',
     nodes:[withIntro(L('cv','📈','Valor medio y concavidad','cv',2),'calculus-intro-forma'),L('lh','♾️','Indeterminaciones y L’Hôpital','lh',2),R('cv7','⏱️','Práctica: ¿qué algoritmo crece más?','real-complejidad'),B('cv9','👹','Jefe final: Coloso Indeterminado','boss-forma')]},
    {id:'linealizacion',title:'Linealización y método de Newton',color:'#3ba776',dark:'#2b8559',
     world:'woolsthorpe',boss:{name:'Manzano Iterativo',title:'Jefe final · Woolsthorpe'},place:'Woolsthorpe y Cambridge, Inglaterra · 1669–1690',hero:'Isaac Newton',
     note:'Newton describe un método iterativo para raíces hacia 1669; Raphson publica una versión simplificada en 1690.',
     nodes:[withIntro(L('la','📐','Linealización','la',2),'calculus-intro-linealizacion'),L('nw','🎯','Método de Newton','nw',2),R('la7','√','Práctica: la raíz de 2','real-raiz'),B('la9','👹','Jefe final: Manzano Iterativo','boss-linealizacion')]},
    {id:'tecnicas',title:'Técnicas de integración y aplicaciones',color:'#9b6bff',dark:'#7a4fd6',
     world:'paris',boss:{name:'Gárgola Integradora',title:'Jefe final · París'},place:'París · 1675',hero:'G. W. Leibniz',
     note:'Con la notación ∫ y dx de Leibniz, sustituir y reconocer la regla del producto en las integrales se vuelve casi mecánico.',
     nodes:[withIntro(L('su','🔁','Sustitución','su',2),'calculus-intro-tecnicas'),L('ip','✂️','Integración por partes','ip',2),L('ap','📦','Áreas, volúmenes y valor medio','ap',2),B('su9','👹','Jefe final: Gárgola Integradora','boss-tecnicas')]},
    {id:'series',title:'Sucesiones, series y Taylor',color:'#1cb0b0',dark:'#148a8a',
     world:'basilea',boss:{name:'Coloso Infinito',title:'Jefe final · Basilea'},place:'Basilea, Suiza · 1735',hero:'Leonhard Euler',
     note:'En 1735 Euler resuelve el problema de Basilea: la suma de los inversos de los cuadrados vale π²/6.',
     nodes:[withIntro(L('se','🔢','Sucesiones','se',2),'calculus-intro-series'),L('sr','Σ','Series','sr',2),L('ty','🧮','Series de Taylor','ty',2),R('se7','⚽','Práctica: la pelota que rebota','real-pelota'),B('se9','👹','Jefe final: Coloso Infinito','boss-series')]},
    {id:'multivariable',title:'Varias variables y descenso de gradiente',color:'#5b8def',dark:'#3f6dc9',
     world:'instituto',place:'París · 1847',hero:'Augustin-Louis Cauchy',
     note:'Cauchy presenta en 1847 ante la Academia de Ciencias un método para minimizar avanzando en la dirección de máxima bajada.',
     nodes:[withIntro(L('pa','∂','Derivadas parciales','pa',2),'calculus-intro-multivariable'),L('gr','🧭','Gradiente','gr',2),L('dg','⛰️','Descenso de gradiente','dg',2),L('ii','▦','Integrales dobles','ii',1),R('pa7','🏔️','Práctica: bajar la colina','real-colina'),B('pa9','👹','Jefe final: Coloso del Gradiente','boss-multivariable')]}
  ]
};
