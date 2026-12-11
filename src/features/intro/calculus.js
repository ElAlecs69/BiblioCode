// Cinemáticas históricas y conceptuales del módulo de Cálculo.
// Cada clave coincide con el ID de una sección curricular (data/calculus.js).
// Las escenas combinan contexto histórico, protagonistas, intuición geométrica y la misión matemática.
// Fuentes de referencia: Newton Project (Oxford), Isaac Newton Institute, Open University,
// Mathematical Association of America, MacTutor (St Andrews), Universidad de British Columbia.
import {box,palette} from '../../world/iso.js';
import {person} from '../../world/char.js';
import {M,W,H,sky,land,txt} from './kit.js';

const C=palette({
  grass:'#78934b',grass2:'#5f7b3b',earth:'#9b774d',stone:'#aaa79a',
  skin:'#e4b18b',skin2:'#b9815d',hair:'#4b3024',wig:'#26202a',
  coat:'#4d5c70',coat2:'#78624c',paper:'#e5d8b9',ink:'#342d29',
  gold:'#f7c84b',blue:'#4aa9d8',red:'#d95b54',green:'#69bd86',
  wood:'#795335',dark:'#172431',purple:'#a78bdb',water:'#477f9c'
});

const line=(g,x1,y1,x2,y2,color='#fff',width=1)=>{
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
};
const point=(g,x,y,color=C.gold,r=2)=>{g.fillStyle=color;g.fillRect(x-r,y-r,r*2+1,r*2+1)};
const grid=(g)=>{
  g.strokeStyle='rgba(220,235,245,.18)';g.lineWidth=1;
  for(let x=16;x<156;x+=20){g.beginPath();g.moveTo(x,14);g.lineTo(x,78);g.stroke()}
  for(let y=20;y<80;y+=15){g.beginPath();g.moveTo(12,y);g.lineTo(156,y);g.stroke()}
};
const curve=(g,fn,color=C.gold,x0=16,x1=148)=>{
  g.strokeStyle=color;g.lineWidth=1.5;g.beginPath();
  for(let x=x0;x<=x1;x+=2){const y=fn(x);if(x===x0)g.moveTo(x,y);else g.lineTo(x,y)}g.stroke();
};
const stars=(g,t)=>{
  for(let i=0;i<24;i++){const x=(i*47)%W,y=(i*19)%36+3;g.fillStyle=(i%4===0&&Math.sin(t*2+i)>0)?'#fff1a6':'#c9d9e8';g.fillRect(x,y,1,1)}
};
const notebook=(g,x,y,t)=>{
  box(g,x,y,18,3,C.wood,M);g.fillStyle='#e6d8b6';g.fillRect(x-8,y-13,16,12);g.fillStyle='#9b7a58';g.fillRect(x-8,y-13,2,12);
  for(let i=0;i<3;i++)line(g,x-4,y-10+i*3,x+5+Math.sin(t+i)*1,y-10+i*3,'#8b7457',1);
};
const newton=(g,x,y,t)=>person(g,x,y,t,C.wig,C.coat,M,C.skin);
const leibniz=(g,x,y,t)=>person(g,x,y,t,C.hair,C.coat2,M,C.skin2);

const newtonIntro={xp:30,w:W,h:H,scenes:[
  {tag:'EL ENIGMA',title:'¿Cómo cambia una curva?',text:'Un camino puede subir suavemente y, unos metros después, volverse casi vertical. Una sola pendiente promedio no cuenta toda la historia: queremos saber qué ocurre exactamente en un punto.',paint(g,t){
    sky(g,[18,30,48],[69,92,112]);stars(g,t);land(g,70,[[75,104,69],[91,115,76]]);
    for(let i=0;i<5;i++)box(g,25+i*25,70-i*5,7,3,i===4?C.gold:C.stone,M);
    curve(g,x=>71-0.007*(x-18)*(x-18),'#f6d36b',10,150);
    const x=28+(t*18%105),y=71-0.007*(x-18)*(x-18);point(g,x,y,C.red,3);txt(g,'¿CUÁNTO CAMBIA AQUÍ?',80,12,'#fff2c6',7);
  }},
  {tag:'LUGAR Y ÉPOCA',title:'Woolsthorpe, 1665–1666',text:'La peste obligó a cerrar Cambridge y el joven Isaac Newton regresó a Woolsthorpe. En esos años trabajó en métodos para hallar tangentes y describir cantidades que cambian: llamó «fluxiones» a sus razones de cambio.',paint(g,t){
    sky(g,[38,55,76],[207,164,111]);land(g,58,[[105,126,76],[125,143,84]]);
    box(g,35,66,32,19,C.earth,M);box(g,35,47,34,4,C.paper,M);box(g,35,43,38,4,C.wood,M);box(g,25,49,8,15,C.wood,M);
    newton(g,102,69,t);notebook(g,126,68,t);txt(g,'LINCOLNSHIRE · INGLATERRA',80,12,'#fff2c6',7);txt(g,'1665 — 1666',80,23,'#fff',8);
  }},
  {tag:'IDEA MATEMÁTICA',title:'De la secante a la tangente',text:'Tomamos dos puntos de una curva y trazamos una secante. Al acercar uno de ellos al otro, la recta se aproxima a la tangente. Su pendiente expresa el cambio instantáneo: la derivada.',paint(g,t){
    sky(g,[15,24,38],[31,52,70]);grid(g);
    const a=74,b=74+Math.max(3,42*(1-(t%5)/5)),f=x=>65-0.012*(x-48)*(x-48);
    curve(g,f,C.gold,22,142);line(g,a,f(a),b,f(b),C.blue,2);line(g,a-32,f(a)+0.024*(a-48)*32,a+32,f(a)-0.024*(a-48)*32,C.red,1);
    point(g,a,f(a),C.gold,3);point(g,b,f(b),C.blue,2);txt(g,'SECANTE  →  TANGENTE',80,12,'#fff',8);txt(g,'f′(a)',a+13,f(a)-8,'#ffe39b',8,'left');
  }},
  {tag:'TU MISIÓN',title:'Medir el cambio instantáneo',text:'En esta sección descubrirás la pendiente en un punto, la razón de cambio y la derivada. No memorices una fórmula sin historia: aprende a mirar una curva y preguntar qué está cambiando.',paint(g,t){
    sky(g,[19,37,58],[60,95,117]);grid(g);curve(g,x=>66-0.008*(x-78)*(x-78),C.green,12,148);
    const x=78+Math.sin(t*1.4)*28,y=66-0.008*(x-78)*(x-78);line(g,x-28,y+4,x+28,y-4,C.gold,2);point(g,x,y,C.red,3);
    txt(g,'f′(a) = pendiente',80,12,'#fff1bd',9);box(g,80,87,28,2,C.gold,M);
  }}
]};

const limitIntro={xp:30,w:W,h:H,scenes:[
  {tag:'EL ENIGMA',title:'Acercarse sin llegar',text:'Una luz se aproxima a una puerta: cada paso es más pequeño, pero la distancia puede seguir disminuyendo. En matemáticas preguntamos a qué valor se acercan los resultados cuando la entrada se aproxima a un punto.',paint(g,t){
    sky(g,[18,28,50],[71,102,128]);stars(g,t);land(g,74);
    box(g,130,74,14,25,C.wood,M);box(g,130,52,18,4,C.gold,M);box(g,125,48,4,5,C.gold,M);
    const x=30+Math.min(88,(t%5)/5*88);point(g,x,67,C.red,3);line(g,x+4,67,126,67,C.blue,1);txt(g,'x  →  a',80,14,'#fff',10);
  }},
  {tag:'CONCEPTO',title:'El valor al que se aproxima',text:'El límite describe el comportamiento de f(x) cerca de a. No exige que x sea igual a a, ni siquiera que f(a) esté definida: lo importante es lo que sucede alrededor.',paint(g,t){
    sky(g,[14,25,39],[34,58,77]);grid(g);const a=82;
    curve(g,x=>64-0.012*(x-82)*(x-82),C.green,18,146);line(g,a,17,a,76,C.red,1);line(g,16,38,148,38,C.gold,1);
    const x=48+Math.sin(t*1.2)*23,y=64-0.012*(x-82)*(x-82);point(g,x,y,C.blue,3);point(g,a,38,C.gold,3);
    txt(g,'f(x) → L',80,12,'#fff',9);txt(g,'x → a',a+9,76,'#ffb0a8',7,'left');
  }},
  {tag:'HISTORIA',title:'Cauchy busca rigor, 1821',text:'Durante siglos se usaron ideas intuitivas de cantidades cada vez más pequeñas. En su Cours d’Analyse de 1821, Augustin-Louis Cauchy formuló una definición de límite que ayudó a dar rigor al análisis matemático.',paint(g,t){
    sky(g,[48,44,62],[190,156,129]);land(g,72,[[118,106,89],[144,127,99]]);
    box(g,28,70,35,20,C.earth,M);box(g,28,49,39,5,C.paper,M);box(g,23,44,47,5,C.wood,M);
    person(g,88,72,t,C.wig,C.purple,M,C.skin);notebook(g,120,70,t);
    txt(g,'PARÍS · 1821',80,12,'#fff1d1',9);txt(g,'A.-L. CAUCHY',80,24,'#fff',7);
  }},
  {tag:'TU MISIÓN',title:'No confundas límite y valor',text:'Aprenderás a leer tablas, gráficas y expresiones para descubrir límites laterales, límites infinitos y continuidad. La pregunta central será: ¿a qué valor se acerca la función?',paint(g,t){
    sky(g,[19,37,58],[50,83,105]);grid(g);curve(g,x=>64-0.016*(x-80)*(x-80),C.green,15,145);
    line(g,80,18,80,78,C.red,1);point(g,80,38,C.gold,3);point(g,80,52,C.red,3);
    txt(g,'lim  f(x) = L',80,12,'#fff',9);txt(g,'x→a',80,82,'#ffe39b',7);
  }}
]};

const rulesIntro={xp:30,w:W,h:H,scenes:[
  {tag:'EL DESAFÍO',title:'¿Derivar cada curva desde cero?',text:'Una curva puede ser una suma de términos, una potencia o una constante. Si repitiéramos todo el razonamiento desde la definición, perderíamos tiempo. Necesitamos reglas confiables para reconocer patrones.',paint(g,t){
    sky(g,[24,33,49],[80,99,115]);grid(g);curve(g,x=>67-0.003*(x-80)*(x-80),C.gold,12,148);curve(g,x=>70-0.0009*(x-80)*(x-80)*(x-80)/3,C.blue,12,148);
    txt(g,'x²   +   3x   +   2',80,12,'#fff',9);txt(g,'PATRONES',80,84,'#f9d77c',8);
  }},
  {tag:'PERSONAJE E HISTORIA',title:'Newton y las potencias',text:'En sus investigaciones de la década de 1660, Newton desarrolló el teorema binomial generalizado y métodos para trabajar con curvas y series. De ese trabajo surgió parte del lenguaje operativo de las derivadas.',paint(g,t){
    sky(g,[37,53,74],[193,155,110]);land(g,64,[[111,130,80],[128,143,91]]);newton(g,68,73,t);notebook(g,107,70,t);
    for(let i=0;i<5;i++)box(g,23+i*26,83,7,Math.max(2,2+i),i%2?C.blue:C.gold,M);
    txt(g,'POTENCIAS Y SERIES',80,12,'#fff1d1',8);txt(g,'1665–1666',80,23,'#fff',7);
  }},
  {tag:'IDEA MATEMÁTICA',title:'Reglas que revelan estructura',text:'La regla de la potencia transforma xⁿ en n·xⁿ⁻¹. La linealidad permite derivar sumas término a término y las constantes se comportan de forma sencilla. Cada regla tiene condiciones y un porqué.',paint(g,t){
    sky(g,[15,25,40],[42,70,91]);grid(g);curve(g,x=>68-0.004*(x-80)*(x-80),C.green,18,142);
    line(g,36,68,124,31,C.red,1);point(g,80,49,C.gold,3);txt(g,'xⁿ  →  n·xⁿ⁻¹',80,12,'#fff',9);
  }},
  {tag:'TU MISIÓN',title:'Construir tu caja de herramientas',text:'Dominarás la regla de la potencia, constantes, sumas y combinaciones de reglas. Luego comprobarás que cada resultado encaja con la pendiente que muestra la gráfica.',paint(g,t){
    sky(g,[23,42,62],[69,104,125]);land(g,78);box(g,80,73,50,8,C.wood,M);box(g,80,62,42,4,C.gold,M);box(g,80,57,34,4,C.paper,M);
    ['+','×','n'].forEach((s,i)=>txt(g,s,54+i*26,50,'#173044',12));txt(g,'REGLAS',80,12,'#fff1c0',9);
  }}
]};

const extremaIntro={xp:30,w:W,h:H,scenes:[
  {tag:'EL MUNDO REAL',title:'Todo se mueve y cambia',text:'Un vehículo acelera, una pelota sube y cae, una empresa busca reducir costos. Para entender esos procesos no basta con saber dónde están: necesitamos describir cómo cambian y cuándo alcanzan un máximo o un mínimo.',paint(g,t){
    sky(g,[23,39,59],[89,120,140]);land(g,73);const x=18+(t*22%120);box(g,x,68,16,7,C.red,M);box(g,x-6,72,5,4,C.dark,M);box(g,x+5,72,5,4,C.dark,M);
    line(g,13,79,147,79,C.gold,1);txt(g,'POSICIÓN · VELOCIDAD · TIEMPO',80,13,'#fff',7);
  }},
  {tag:'IDEA MATEMÁTICA',title:'La derivada mide velocidad',text:'La derivada conecta una función con su razón de cambio instantánea. Si la función describe posición respecto al tiempo, su derivada describe velocidad; la derivada de la velocidad describe aceleración.',paint(g,t){
    sky(g,[17,29,46],[50,80,103]);grid(g);curve(g,x=>66-0.006*(x-25)*(x-25)+0.00006*(x-25)*(x-25)*(x-25),C.green,15,145);
    const x=85,y=66-0.006*(x-25)*(x-25)+0.00006*(x-25)*(x-25)*(x-25);point(g,x,y,C.gold,3);line(g,x-22,y+10,x+22,y-10,C.red,2);
    txt(g,'s(t)  →  v(t)  →  a(t)',80,12,'#fff',9);
  }},
  {tag:'CIMAS Y VALLES',title:'¿Dónde deja de subir?',text:'En una cima o un valle suave, la tangente suele ser horizontal y la derivada vale cero. Pero no todo punto con derivada cero es un extremo: también hay que estudiar el comportamiento alrededor.',paint(g,t){
    sky(g,[20,32,52],[60,92,118]);grid(g);curve(g,x=>37+0.008*(x-80)*(x-80),C.gold,14,146);point(g,80,37,C.red,3);line(g,47,37,113,37,C.blue,2);
    txt(g,'MÍNIMO LOCAL',80,12,'#fff1c0',8);txt(g,'f′(a) = 0',80,80,'#fff',8);
  }},
  {tag:'TU MISIÓN',title:'Optimizar con criterio',text:'Usarás derivadas para analizar movimiento, localizar extremos y resolver problemas de optimización. La meta no es solo encontrar un número: es justificar por qué representa una mejor solución.',paint(g,t){
    sky(g,[20,43,63],[80,115,133]);land(g,76);curve(g,x=>71-0.009*(x-80)*(x-80),C.green,14,146);line(g,80,30,80,75,C.gold,1);point(g,80,13,C.red,3);
    txt(g,'MÁXIMO  ·  MÍNIMO',80,12,'#fff',8);
  }}
]};

const leibnizIntro={xp:30,w:W,h:H,scenes:[
  {tag:'PERSONAJE',title:'Leibniz y el lenguaje del cálculo',text:'Gottfried Wilhelm Leibniz trabajó de forma independiente en el cálculo durante la década de 1670. Buscó una notación que permitiera ver las relaciones entre pequeñas variaciones y operaciones matemáticas.',paint(g,t){
    sky(g,[35,43,66],[183,142,120]);land(g,70,[[112,112,98],[136,124,100]]);leibniz(g,70,73,t);notebook(g,112,71,t);
    txt(g,'PARÍS · DÉCADA DE 1670',80,12,'#fff0d6',8);
  }},
  {tag:'IDEA MATEMÁTICA',title:'dx y dy: cambios pequeños',text:'La notación dy/dx expresa cómo cambia y respecto a x. En el cálculo moderno se interpreta mediante el límite del cociente de incrementos; no es simplemente una fracción ordinaria en todos los contextos.',paint(g,t){
    sky(g,[14,29,47],[37,65,89]);grid(g);curve(g,x=>66-0.006*(x-40)*(x-40),C.green,14,145);
    line(g,76,51,105,39,C.red,2);line(g,76,51,105,51,C.blue,1);line(g,105,39,105,51,C.gold,1);
    txt(g,'dy',104,33,'#fff',8);txt(g,'dx',90,61,'#fff',8);txt(g,'dy / dx',80,12,'#fff1bd',10);
  }},
  {tag:'CONTEXTO HISTÓRICO',title:'De los manuscritos a la publicación',text:'Leibniz desarrolló su notación en manuscritos de 1675–1676 y publicó trabajos sobre cálculo en la década de 1680. La notación sobrevivió porque hace visibles las operaciones y sus relaciones.',paint(g,t){
    sky(g,[28,34,50],[87,75,82]);box(g,80,75,62,5,C.wood,M);box(g,80,68,54,3,C.paper,M);
    for(let i=0;i<4;i++){g.fillStyle='#e5d8b9';g.fillRect(49+i*16,33+(i%2)*3,12,28);for(let k=0;k<3;k++)line(g,51+i*16,39+k*6,59+i*16,39+k*6,'#9a795b',1)}
    leibniz(g,121,66,t);txt(g,'1675  →  1684',80,12,'#fff',9);
  }},
  {tag:'TU MISIÓN',title:'Leer el cambio con símbolos',text:'Aprenderás a interpretar diferenciales y cocientes, conectar la notación con la pendiente de una curva y distinguir la intuición histórica de la definición matemática moderna.',paint(g,t){
    sky(g,[17,35,54],[61,101,123]);grid(g);curve(g,x=>65-0.004*(x-76)*(x-76),C.gold,14,146);
    txt(g,'dy / dx',80,12,'#fff',10);point(g,76,65,C.red,3);line(g,52,65,101,65,C.blue,1);
  }}
]};

const chainIntro={xp:30,w:W,h:H,scenes:[
  {tag:'EL ENIGMA',title:'Cuando una función contiene otra',text:'Imagina una máquina dentro de otra: primero transformas x en u y después conviertes u en y. ¿Cómo se transmite el cambio de la entrada hasta el resultado final?',paint(g,t){
    sky(g,[19,31,49],[64,91,111]);land(g,75);box(g,37,65,28,15,C.blue,M);box(g,37,48,22,4,C.paper,M);box(g,122,65,28,15,C.purple,M);box(g,122,48,22,4,C.paper,M);
    line(g,53,56,106,56,C.gold,2);point(g,80+Math.sin(t*2)*10,56,C.red,3);txt(g,'x → u → y',80,13,'#fff',10);
  }},
  {tag:'REGLA DE LA CADENA',title:'Los cambios se multiplican',text:'Si y depende de u y u depende de x, la regla de la cadena conecta las tasas: dy/dx = (dy/du)(du/dx). El cambio atraviesa cada etapa de la composición.',paint(g,t){
    sky(g,[15,28,44],[41,70,94]);grid(g);box(g,24,63,27,13,C.blue,M);box(g,69,63,27,13,C.purple,M);box(g,114,63,27,13,C.green,M);
    line(g,40,55,80,55,C.gold,2);line(g,85,55,125,55,C.gold,2);txt(g,'dy/du × du/dx',80,13,'#fff',9);txt(g,'dy/dx',80,83,'#ffe6a8',8);
  }},
  {tag:'REGLA DEL PRODUCTO',title:'Dos cantidades que crecen juntas',text:'Cuando multiplicamos dos funciones, ambas pueden cambiar a la vez. La regla del producto suma las dos contribuciones: (fg)′ = f′g + fg′. No se deriva cada factor y se multiplican sin más.',paint(g,t){
    sky(g,[24,36,55],[76,97,116]);grid(g);const h=15+Math.sin(t*1.5)*4;
    box(g,48,68,27,h,C.blue,M);box(g,108,68,27,10+h*.6,C.gold,M);line(g,48,45,108,45,C.red,2);
    txt(g,'(fg)′ = f′g + fg′',80,13,'#fff',9);
  }},
  {tag:'HISTORIA Y MISIÓN',title:'De los manuscritos a tus problemas',text:'Leibniz ya empleaba reglas para productos y composiciones en sus manuscritos del siglo XVII. En esta sección conectarás esas ideas con problemas concretos, como el movimiento de una bicicleta.',paint(g,t){
    sky(g,[33,54,74],[133,166,171]);land(g,73);const x=80+Math.sin(t*1.3)*18;
    g.strokeStyle='#f2d77b';g.lineWidth=2;g.beginPath();g.arc(x-17,68,8,0,Math.PI*2);g.arc(x+18,68,8,0,Math.PI*2);g.stroke();line(g,x-17,68,x,51,C.red,2);line(g,x,51,x+18,68,C.blue,2);line(g,x-17,68,x+18,68,C.gold,2);
    txt(g,'CADENA  +  PRODUCTO',80,12,'#fff',8);
  }}
]};

const integralIntro={xp:30,w:W,h:H,scenes:[
  {tag:'EL PROBLEMA',title:'¿Cómo medir un área curva?',text:'Un terreno no siempre tiene forma de rectángulo. Para medir la región bajo una curva podemos dividirla en franjas cada vez más estrechas y sumar sus áreas.',paint(g,t){
    sky(g,[18,31,48],[49,79,100]);grid(g);curve(g,x=>66-0.006*(x-27)*(x-27),C.gold,18,140);
    const n=4+Math.floor((t%4)*3);for(let i=0;i<n;i++){const x=25+i*110/n,y=66-0.006*(x-27)*(x-27);g.fillStyle='rgba(92,190,150,.45)';g.fillRect(x,Math.max(26,y),110/n-1,66-Math.max(26,y))}
    line(g,18,66,145,66,'#fff',1);txt(g,'SUMAR MUCHAS PARTES',80,12,'#fff',8);
  }},
  {tag:'RAÍCES HISTÓRICAS',title:'Arquímedes y el agotamiento',text:'Mucho antes del cálculo moderno, Arquímedes y otros matemáticos griegos aproximaban áreas y volúmenes mediante figuras inscritas y circunscritas. El método de agotamiento anticipó ideas que hoy expresamos con límites.',paint(g,t){
    sky(g,[34,48,67],[100,125,133]);land(g,76);g.strokeStyle=C.gold;g.lineWidth=1;g.beginPath();g.arc(80,63,28,0,Math.PI*2);g.stroke();
    for(let i=0;i<8;i++){const a=i*Math.PI/4;line(g,80,63,80+28*Math.cos(a),63+28*Math.sin(a),C.blue,1)}
    txt(g,'ARQUÍMEDES',80,12,'#fff',9);txt(g,'ÁREA POR APROXIMACIÓN',80,84,'#fff1c0',7);
  }},
  {tag:'NEWTON Y LEIBNIZ',title:'Dos caminos, una relación',text:'Newton desarrolló métodos de fluxiones y estudió el vínculo inverso entre tangentes y áreas. Leibniz creó una notación poderosa para las sumas infinitesimales. Ambos contribuyeron, de manera independiente, al cálculo moderno.',paint(g,t){
    sky(g,[22,35,55],[81,111,127]);land(g,72);newton(g,38,71,t);leibniz(g,121,71,t);
    line(g,49,44,111,44,C.gold,2);point(g,80,44,C.red,3);txt(g,'TANGENTE  ↔  ÁREA',80,13,'#fff',8);
  }},
  {tag:'LEIBNIZ · 1675',title:'La S de una suma: ∫',text:'El 29 de octubre de 1675, Leibniz escribió el signo ∫ en un manuscrito: una S alargada, por summa (suma). La integral permite acumular cantidades infinitesimales y medir áreas mediante un límite.',paint(g,t){
    sky(g,[18,29,45],[45,72,94]);grid(g);curve(g,x=>63-0.004*(x-38)*(x-38),C.green,18,142);
    g.fillStyle='rgba(247,200,75,.38)';g.beginPath();g.moveTo(18,66);for(let x=18;x<=142;x+=2)g.lineTo(x,63-0.004*(x-38)*(x-38));g.lineTo(142,66);g.closePath();g.fill();
    txt(g,'∫',80,52,'#fff4c8',25);txt(g,'29 OCTUBRE 1675',80,12,'#fff',8);
  }},
  {tag:'TU MISIÓN',title:'Conectar derivar e integrar',text:'Aprenderás sumas de Riemann, áreas, antiderivadas y el teorema fundamental del cálculo. Descubrirás por qué derivación e integración se relacionan como operaciones inversas bajo las condiciones adecuadas.',paint(g,t){
    sky(g,[20,40,62],[65,104,125]);grid(g);curve(g,x=>62-0.004*(x-80)*(x-80),C.gold,14,146);g.fillStyle='rgba(99,195,151,.35)';g.fillRect(28,62,104,4);
    txt(g,'d/dx   ↔   ∫',80,13,'#fff',12);txt(g,'CAMBIO  ↔  ACUMULACIÓN',80,83,'#fff1c0',7);
  }}
]};

export const calculusIntros={
  newton:newtonIntro,
  limite:limitIntro,
  reglas:rulesIntro,
  extremos:extremaIntro,
  leibniz:leibnizIntro,
  cadena:chainIntro,
  integral:integralIntro
};
