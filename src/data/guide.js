// Guía por unidad: diccionario de conceptos, datos curiosos y línea del tiempo. Clave = id de unidad curricular.
// Para otro curso: añade una entrada con el id de su unidad (hero = rasgos del personaje que se dibuja).
export const GUIDE={
  uruk:{
    hero:{name:'Contable de Uruk',hair:'#1f140e',style:2,shirt:'#efe6d0',skin:'#b98a5f'},
    intro:'Cómo las fichas de arcilla y las tablillas convirtieron el conteo en números escritos.',
    terms:[
      {t:'Ficha de arcilla',d:'Pequeño objeto de arcilla (cono, esfera, disco…) que representaba una cantidad de algo, por ejemplo una medida de grano.'},
      {t:'Sobre de arcilla',d:'Bola hueca que guardaba fichas; las marcas de fuera indicaban cuántas había dentro.'},
      {t:'Tablilla',d:'Pieza plana de arcilla donde se imprimían o grababan los números.'},
      {t:'Valor posicional',d:'El valor de una cifra depende del lugar que ocupa: en 52 el 5 vale 50; en 25 vale 5.'},
      {t:'Decena',f:'1 decena = 10 unidades',d:'Grupo de diez unidades.'},
      {t:'Unidad',d:'Cada elemento suelto que se cuenta.'}
    ],
    facts:[
      'Las fichas de arcilla se usaban en el Cercano Oriente desde hace unos 9500 años, mucho antes de que existiera la escritura.',
      'Hacia 3300 a. C., en ciudades como Uruk, había ya unos 15 tipos de fichas y cientos de variantes.',
      'Hacia 3000 a. C. empezaron a anotarse nombres de personas en las tablillas económicas de Uruk.',
      'La idea de que las fichas dieron origen a la escritura es de Denise Schmandt-Besserat; otros especialistas la discuten.'
    ],
    time:[
      ['~7500 a. C.','Aparecen las fichas de arcilla en el Cercano Oriente, junto con la agricultura.'],
      ['~3500 a. C.','Con las primeras ciudades se multiplican las formas de ficha.'],
      ['~3300 a. C.','Las fichas se guardan en sobres de arcilla con marcas por fuera.'],
      ['~3200 a. C.','Tablillas sólidas con números reemplazan a los sobres.'],
      ['~3000 a. C.','Se anotan nombres propios en tablillas administrativas de Uruk.']
    ]
  },
  conteo:{
    hero:{name:'Tallador de Ishango',hair:'#1f140e',style:2,shirt:'#a8672f',skin:'#6b4429'},
    intro:'Qué es contar, dónde y cuándo empezó, y quiénes dejaron las primeras marcas.',
    terms:[
      {t:'Contar',d:'Decir cuántas cosas hay asignando a cada una un número, en orden y sin repetir.'},
      {t:'Cantidad',d:'Cuánto hay de algo. No depende de qué sean las cosas ni de cómo estén colocadas.'},
      {t:'Número',d:'Palabra o símbolo que nombra una cantidad: tres, 3, III…'},
      {t:'Correspondencia uno a uno',d:'Emparejar cada objeto con un solo número (o con un solo objeto de otro grupo) sin saltar ni repetir.'},
      {t:'Cardinalidad',d:'El último número que dices al contar indica cuántos objetos hay en total.'},
      {t:'Subitizar',d:'Reconocer una cantidad pequeña de un vistazo, sin contar uno por uno.'},
      {t:'Marca de conteo',d:'Raya que representa una unidad. Agruparlas de 5 en 5 facilita leerlas.'},
      {t:'Decena',f:'1 decena = 10 unidades',d:'Grupo de diez. Contar de 10 en 10 es contar decenas.'}
    ],
    facts:[
      'Los bebés y algunos animales distinguen cantidades pequeñas sin saber contar con palabras: es el «sentido numérico».',
      'El hueso de Ishango mide unos 10 cm, lleva un trozo de cuarzo en la punta y tiene unas 168 marcas en tres columnas.',
      'Nadie sabe con certeza para qué sirvió: se ha propuesto un registro de cuentas, un calendario lunar o un juego aritmético.',
      'Los restos de Ishango corresponden a Homo sapiens que vivían de la pesca y la recolección junto al lago Eduardo.'
    ],
    time:[
      ['~40 000 años','Hueso de Lebombo (Border Cave, África austral): un peroné de babuino con muescas.'],
      ['~30 000 años','Hueso de lobo de Dolní Věstonice (hoy Rep. Checa) con 57 marcas agrupadas de cinco en cinco.'],
      ['~20 000 años','Los talladores de Ishango marcan un hueso con grupos de muescas.'],
      ['1950','El geólogo belga Jean de Heinzelin de Braucourt encuentra el hueso en Ishango, entonces Congo Belga.'],
      ['Hoy','El hueso se conserva en el Instituto Real Belga de Ciencias Naturales, en Bruselas.']
    ]
  },
  newton:{
    hero:{name:'Newton',hair:'#d6d6d6',style:2,shirt:'#8a4a26'},
    intro:'Qué es la derivada, de dónde salió y por qué sirve para medir el cambio.',
    terms:[
      {t:'Derivada',f:"f′(x) = lím(h→0) [f(x+h) − f(x)] / h",d:'Mide qué tan rápido cambia una función en un punto: es la pendiente de su recta tangente.'},
      {t:'Pendiente',f:'m = Δy / Δx',d:'Cambio vertical entre cambio horizontal de una recta. Cuanto más empinada, mayor la pendiente.'},
      {t:'Recta tangente',d:'Recta que toca la curva en un punto y lleva allí su misma dirección.'},
      {t:'Razón de cambio',d:'Cuánto varía una cantidad respecto a otra. Ejemplo: la velocidad es el cambio de posición por unidad de tiempo.'},
      {t:'Límite',d:'Valor al que se acerca una expresión cuando la variable se aproxima a un número. Es la base rigurosa de la derivada.'},
      {t:'Fluxión',d:'Nombre que daba Newton a la razón de cambio de una cantidad «fluente» (que varía con el tiempo). La escribía con un punto sobre la letra: ẋ.'},
      {t:'Regla de la potencia',f:'d/dx xⁿ = n·xⁿ⁻¹',d:'Para derivar una potencia, baja el exponente como factor y réstale 1.'},
      {t:'Derivada de una constante',f:'d/dx c = 0',d:'Lo que no cambia no tiene pendiente: una recta horizontal tiene pendiente cero.'}
    ],
    facts:[
      'La velocidad que marca un velocímetro es la derivada de tu posición respecto al tiempo, y la aceleración es la derivada de la velocidad.',
      'La notación de punto de Newton (ẋ) sigue usándose en física para derivadas respecto al tiempo.',
      'Newton escribió su método de fluxiones en 1671, pero no se publicó hasta 1736, nueve años después de su muerte.',
      'Newton no hablaba de «límites» como hoy: su idea de cantidades que se desvanecen era intuitiva. El rigor llegó en el siglo XIX.'
    ],
    time:[
      ['1665–67','La peste cierra la Universidad de Cambridge. Newton vuelve a Woolsthorpe, Lincolnshire, y allí desarrolla sus fluxiones.'],
      ['1669','Escribe «De analysi», que circula entre colegas pero no se publica hasta 1711.'],
      ['1671','Redacta el «Método de las fluxiones».'],
      ['1687','Publica los «Principia», con el cálculo expresado sobre todo en lenguaje geométrico.'],
      ['1711','Se publica por fin «De analysi».'],
      ['1736','Aparece el «Método de las fluxiones», ya póstumo.']
    ]
  },
  leibniz:{
    hero:{name:'Leibniz',hair:'#b5651d',style:2,shirt:'#2b70c9'},
    intro:'La notación que usamos hoy (dy/dx, ∫) y cómo nació.',
    terms:[
      {t:'Diferencial',f:"dy = f′(x)·dx",d:'Cambio infinitamente pequeño de una variable. dx y dy representan variaciones diminutas de x e y.'},
      {t:'Notación de Leibniz',f:'dy/dx',d:'Escribe la derivada como un cociente de diferenciales. Es la notación más extendida en la actualidad.'},
      {t:'Integral',f:'∫ f(x) dx',d:'Suma continua de infinitas piezas diminutas: sirve para calcular áreas, volúmenes y acumulaciones.'},
      {t:'Antiderivada',d:'Función cuya derivada es la función dada. La integral indefinida es su familia completa (+ C).'},
      {t:'Teorema fundamental del cálculo',d:'Derivar e integrar son operaciones inversas: conecta pendientes con áreas.'},
      {t:'Infinitesimal',d:'Cantidad «más pequeña que cualquier número positivo». Leibniz la usaba como herramienta; hoy se formaliza con límites.'},
      {t:'Regla de la cadena',f:'dy/dx = (dy/du)·(du/dx)',d:'Deriva funciones compuestas. La notación de Leibniz hace que parezca que «se cancelan» los du.'},
      {t:'Regla del producto',f:'(uv)′ = u′v + uv′',d:'Derivada de un producto de funciones. También se le llama regla de Leibniz.'}
    ],
    facts:[
      'El símbolo ∫ es una «S» alargada, por la palabra latina summa (suma).',
      'Leibniz usó por primera vez ∫ y dy/dx en manuscritos de octubre–noviembre de 1675.',
      'Eligió su notación con cuidado porque pensaba que un buen símbolo ayuda a pensar. La de Leibniz ganó en uso a la de Newton.',
      'En 1673 presentó en Londres una calculadora mecánica capaz de multiplicar y dividir.',
      'Además de matemático fue filósofo, jurista y diplomático.'
    ],
    time:[
      ['1672','Llega a París, donde estudia con Christiaan Huygens.'],
      ['1673','Viaja a Londres y presenta su calculadora mecánica.'],
      ['1675','Usa por primera vez ∫ y dy/dx en sus manuscritos.'],
      ['1676','Deja París y se instala en Hannover.'],
      ['1684','Publica su cálculo diferencial en «Nova Methodus» (Acta Eruditorum).'],
      ['1686','Publica sus primeros resultados sobre cálculo integral.']
    ]
  }
};
// Guías de las secciones añadidas (clave = id de unidad dentro de los módulos curriculares).
const H={newton:{name:'Newton',hair:'#d6d6d6',style:2,shirt:'#8a4a26'},leibniz:{name:'Leibniz',hair:'#d6d6d6',style:2,shirt:'#2b70c9'}};
Object.assign(GUIDE,{
  valor:{hero:{name:'Escriba de Babilonia',hair:'#1f140e',style:2,shirt:'#c9a46a',skin:'#b98a5f'},
    intro:'Por qué el lugar de una cifra cambia su valor, qué hace el cero y por qué aún contamos el tiempo en base 60.',
    terms:[{t:'Valor posicional',d:'El valor de una cifra depende de su lugar: en 52 el 5 vale 50; en 25 vale 5.'},
      {t:'Base',f:'base 10 · base 60',d:'Cuántas unidades de un lugar forman 1 del siguiente. Nosotros agrupamos de 10 en 10; los babilonios, de 60 en 60.'},
      {t:'Cero (marcador de lugar)',d:'Signo que indica «aquí no hay nada», para no confundir 205 con 25.'},
      {t:'Reagrupación',d:'Canjear 10 unidades por 1 decena (el «me llevo una»).'},
      {t:'Sistema aditivo',d:'Los valores de los símbolos se suman sin importar el orden, como en los números romanos.'}],
    facts:['En la tablilla YBC 7289 (~1800–1600 a. C.) un escriba aproxima √2 como 1;24,51,10 en base 60, que en decimales es 1,41421296…','Aún usamos la base 60: una hora tiene 60 minutos, un minuto 60 segundos y un círculo 360 grados.','El número 60 tiene 12 divisores, lo que facilita repartir en partes iguales.'],
    time:[['~2000–1800 a. C.','Escribas babilonios usan un sistema posicional en base 60.'],['~300 a. C.','Aparece un signo para el lugar vacío.'],['628 d. C.','Brahmagupta da reglas para operar con el cero como número.'],['1202','Fibonacci difunde en Europa los numerales indo-arábigos con su «Liber Abaci».']]},
  limite:{hero:H.newton,intro:'Qué significa acercarse a un valor, por qué el límite ignora el punto exacto y cómo la derivada nace de un límite.',
    terms:[{t:'Límite',f:'lím(x→a) f(x) = L',d:'El valor al que se acerca f(x) cuando x se acerca a a, sin importar lo que pase justo en a.'},
      {t:'Límite lateral',d:'El límite acercándose solo por la izquierda o solo por la derecha. Si difieren, el límite no existe.'},
      {t:'Continuidad',d:'f es continua en a si el límite coincide con f(a): la gráfica se dibuja sin levantar el lápiz.'},
      {t:'Cociente incremental',f:'[f(x+h) − f(x)] / h',d:'Pendiente de la secante entre x y x + h. Su límite cuando h → 0 es la derivada.'},
      {t:'Derivable',d:'Tiene derivada en ese punto. Derivable implica continua, pero no al revés (|x| en 0).'}],
    facts:['Cauchy definió límite y continuidad en su «Cours d’analyse» (1821).','Berkeley (1734) llamó a los infinitesimales de Newton «fantasmas de cantidades difuntas».','La definición ε–δ se atribuye a Weierstrass (hacia 1860).'],
    time:[['1687','Newton publica los Principia con «razones primeras y últimas».'],['1734','Berkeley critica los infinitesimales en «El analista».'],['1821','Cauchy publica su «Cours d’analyse».'],['~1860','Weierstrass formaliza la definición ε–δ.']]},
  reglas:{hero:H.newton,intro:'Las reglas que permiten derivar sin calcular límites cada vez, y por qué funcionan.',
    terms:[{t:'Regla de la potencia',f:'d/dx xⁿ = n·xⁿ⁻¹',d:'Baja el exponente como factor y réstale 1.'},
      {t:'Linealidad',f:'(af + bg)′ = af′ + bg′',d:'La derivada respeta sumas, restas y múltiplos constantes.'},
      {t:'Recta tangente',f:'y − f(a) = f′(a)(x − a)',d:'Recta que pasa por (a, f(a)) con pendiente f′(a).'},
      {t:'Punto de inflexión',d:'Donde la curva cambia de curvatura; la curva puede cruzar su tangente (x³ en 0).'}],
    facts:['El área de un cuadrado x² crece por dos franjas largas: por eso su derivada es 2x.','El área del círculo πr² tiene derivada 2πr, la circunferencia.','Newton generalizó el teorema del binomio a exponentes no enteros hacia 1665.'],
    time:[['1665','Newton generaliza el binomio.'],['1666','Primeros manuscritos de fluxiones en Woolsthorpe.'],['1671','Redacta el «Método de las fluxiones».']]},
  extremos:{hero:H.newton,intro:'Velocidad, aceleración y cómo encontrar máximos y mínimos con la derivada.',
    terms:[{t:'Velocidad',f:'v = s′',d:'Derivada de la posición.'},{t:'Aceleración',f:'a = v′ = s″',d:'Derivada de la velocidad.'},
      {t:'Punto crítico',d:'Punto donde f′ = 0 o f′ no existe: candidato a máximo o mínimo.'},
      {t:'Optimizar',d:'Hallar el mejor valor de algo (área, costo…) usando la derivada.'}],
    facts:['Fermat ideó hacia 1636 un método de máximos y mínimos antes de que existiera la derivada.','La segunda ley de Newton, F = m·a, usa la segunda derivada de la posición.','Con 20 m de cerca el rectángulo de mayor área es un cuadrado de 5 × 5.'],
    time:[['~1636','Fermat: método de máximos y mínimos.'],['1687','Newton publica los Principia y sus leyes del movimiento.']]},
  cadena:{hero:H.leibniz,intro:'Cómo se derivan funciones compuestas y productos, y por qué la notación de Leibniz ayuda.',
    terms:[{t:'Función compuesta',f:'f(g(x))',d:'Una función aplicada al resultado de otra.'},{t:'Regla de la cadena',f:'dy/dx = dy/du · du/dx',d:'Las razones de cambio encadenadas se multiplican.'},
      {t:'Regla del producto',f:'(uv)′ = u′v + uv′',d:'Dos franjas del rectángulo uv más una esquina despreciable.'}],
    facts:['Leibniz publicó su método en 1684 en la revista Acta Eruditorum.','Cancelar «du» en dy/du · du/dx funciona como mnemotecnia, pero no es una cancelación real.','Una bicicleta es una cadena de razones: pedal → plato → piñón → rueda.'],
    time:[['1675','Leibniz fija su notación dy/dx y ∫.'],['1684','Publica «Nova methodus» en Acta Eruditorum.']]},
  integral:{hero:H.leibniz,intro:'Qué es acumular, cómo se relaciona con el área y por qué derivar e integrar son procesos inversos.',
    terms:[{t:'Integral definida',f:'∫ₐᵇ f(x) dx',d:'Acumulación de f entre a y b: área con signo bajo la curva.'},{t:'Antiderivada',d:'Función F con F′ = f.'},
      {t:'Constante de integración',f:'+ C',d:'Todas las antiderivadas difieren en una constante.'},
      {t:'Teorema fundamental',f:'∫ₐᵇ f = F(b) − F(a)',d:'Conecta derivadas e integrales.'}],
    facts:['Leibniz escribió por primera vez ∫ el 29 de octubre de 1675.','Arquímedes calculó áreas bajo parábolas hacia el 250 a. C. con el método de exhaución.','Isaac Barrow, maestro de Newton, preparó geométricamente el teorema fundamental.'],
    time:[['~250 a. C.','Arquímedes calcula el área de un segmento de parábola.'],['1670','Barrow publica sus «Lectiones geometricae».'],['1675','Leibniz introduce el signo ∫.'],['1854','Riemann formaliza la integral.']]}
});
import {GUIDE_SOCIETY} from './guide-society.js';
Object.assign(GUIDE,GUIDE_SOCIETY);

import {GA} from './geometry-content.js';
const GA_TERMS={'ga-intro':[['Lugar geométrico','Conjunto de puntos que cumplen una condición.']],'ga-polar':[['Coordenadas polares','Distancia al polo y ángulo con el eje polar.']],'ga-vectores':[['Producto cruz','Vector perpendicular a otros dos.']],'ga-rectas':[['Vector normal','Vector perpendicular a un plano.']],'ga-curvas':[['Parámetro','Variable que recorre la curva.']],'ga-superficies':[['Traza','Intersección de una superficie con un plano.']]};
for(const s of GA)GUIDE[s.id]={hero:{name:s.people[0][0],hair:'#4a4a4a',style:2,shirt:'#2f3f5a',skin:'#e4b18b'},intro:s.people[0][1][0],terms:GA_TERMS[s.id].map(([t,d])=>({t,d})),facts:[...s.people[1][1],s.egg],time:[]};
import {PHYS} from './physics-content.js';
for(const s of PHYS)GUIDE[s.id]={hero:{name:s.people[0][0],hair:'#4a4a4a',style:2,shirt:'#2f3f5a',skin:'#e4b18b'},intro:s.idea,terms:[{t:s.title,d:s.idea}],facts:[...s.people.flatMap(p=>p[1]),s.egg],time:[]};
import {PROG} from './programming-content.js';
for(const s of PROG)GUIDE[s.id]={hero:{name:s.people[0][0],hair:'#4a4a4a',style:2,shirt:'#2f3f5a',skin:'#e4b18b'},intro:s.idea,terms:[{t:s.title,d:s.idea}],facts:[...s.people.flatMap(p=>p[1]),s.egg],time:[]};
