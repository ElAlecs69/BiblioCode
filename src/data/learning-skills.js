// Catálogo de habilidades observables. Cada pregunta se vincula a una habilidad
// concreta para que las estadísticas no se limiten a un porcentaje global.
export const skillCatalog={
  'counting.quantity':{label:'Cantidad y correspondencia uno a uno',area:'Sentido numérico',subject:'Conteo',unit:'conteo'},
  'counting.grouping':{label:'Agrupación, sumas y restas',area:'Aritmética inicial',subject:'Conteo',unit:'conteo'},
  'counting.parity':{label:'Paridad y patrones',area:'Aritmética inicial',subject:'Conteo',unit:'conteo'},
  'numeration.symbols':{label:'Símbolos y abstracción numérica',area:'Sistemas de numeración',subject:'Sistemas de numeración',unit:'uruk'},
  'numeration.base10':{label:'Agrupación en base 10',area:'Valor posicional',subject:'Sistemas de numeración',unit:'valor'},
  'numeration.place':{label:'Valor posicional y comparación',area:'Valor posicional',subject:'Sistemas de numeración',unit:'valor'},
  'numeration.parity':{label:'Paridad en sistemas de numeración',area:'Aritmética',subject:'Sistemas de numeración',unit:'valor'},
  'numeration.zero':{label:'Cero como marcador de posición',area:'Valor posicional',subject:'Sistemas de numeración',unit:'valor'},
  'numeration.base60':{label:'Sistema sexagesimal',area:'Bases numéricas',subject:'Sistemas de numeración',unit:'valor'},
  'calc.secant-slope':{label:'Pendiente y recta secante',area:'Razón de cambio',subject:'Cálculo',unit:'newton'},
  'calc.average-rate':{label:'Razón de cambio media',area:'Razón de cambio',subject:'Cálculo',unit:'newton'},
  'calc.instant-rate':{label:'Razón de cambio instantánea',area:'Derivadas',subject:'Cálculo',unit:'newton'},
  'calc.tangent':{label:'Recta tangente y pendiente local',area:'Derivadas',subject:'Cálculo',unit:'newton'},
  'calc.limit-concept':{label:'Concepto intuitivo de límite',area:'Límites',subject:'Cálculo',unit:'limite'},
  'calc.limit-algebra':{label:'Evaluación y simplificación de límites',area:'Límites',subject:'Cálculo',unit:'limite'},
  'calc.one-sided-limit':{label:'Límites laterales y continuidad',area:'Límites',subject:'Cálculo',unit:'limite'},
  'calc.derivative-definition':{label:'Definición de derivada mediante límites',area:'Límites',subject:'Cálculo',unit:'limite'},
  'calc.differentiability':{label:'Continuidad y diferenciabilidad',area:'Límites',subject:'Cálculo',unit:'limite'},
  'calc.power-rule':{label:'Regla de la potencia',area:'Reglas de derivación',subject:'Cálculo',unit:'reglas'},
  'calc.sum-rule':{label:'Linealidad y derivada de una suma',area:'Reglas de derivación',subject:'Cálculo',unit:'reglas'},
  'calc.constant-rule':{label:'Constantes y múltiplos constantes',area:'Reglas de derivación',subject:'Cálculo',unit:'reglas'},
  'calc.derivative-evaluation':{label:'Evaluar derivadas en un punto',area:'Reglas de derivación',subject:'Cálculo',unit:'reglas'},
  'calc.velocity':{label:'Velocidad y aceleración',area:'Movimiento',subject:'Cálculo',unit:'extremos'},
  'calc.monotonicity':{label:'Crecimiento y decrecimiento',area:'Análisis de funciones',subject:'Cálculo',unit:'extremos'},
  'calc.critical-points':{label:'Puntos críticos y extremos',area:'Optimización',subject:'Cálculo',unit:'extremos'},
  'calc.optimization':{label:'Optimización de funciones',area:'Optimización',subject:'Cálculo',unit:'extremos'},
  'calc.tangent-equation':{label:'Ecuación y propiedades de tangentes',area:'Geometría diferencial',subject:'Cálculo',unit:'extremos'},
  'calc.differential':{label:'Diferenciales y unidades',area:'Notación de Leibniz',subject:'Cálculo',unit:'leibniz'},
  'calc.notation':{label:'Notaciones de Newton, Leibniz y Lagrange',area:'Notación de derivadas',subject:'Cálculo',unit:'leibniz'},
  'calc.higher-derivative':{label:'Derivadas de orden superior',area:'Notación de derivadas',subject:'Cálculo',unit:'leibniz'},
  'calc.chain-rule':{label:'Regla de la cadena',area:'Derivación compuesta',subject:'Cálculo',unit:'cadena'},
  'calc.product-rule':{label:'Regla del producto',area:'Derivación de productos',subject:'Cálculo',unit:'cadena'},
  'calc.accumulation':{label:'Acumulación y antiderivadas',area:'Integrales',subject:'Cálculo',unit:'integral'},
  'calc.area':{label:'Área bajo la curva',area:'Integrales',subject:'Cálculo',unit:'integral'},
  'calc.antiderivative':{label:'Primitivas y antiderivadas',area:'Integrales',subject:'Cálculo',unit:'integral'},
  'calc.fundamental-theorem':{label:'Teorema fundamental del cálculo',area:'Integrales',subject:'Cálculo',unit:'integral'},
  'calc.definite-integral':{label:'Integral definida y simetría',area:'Integrales',subject:'Cálculo',unit:'integral'}
};

// Una entrada por ejercicio, en el mismo orden del banco de preguntas.
export const exerciseSkillMap={
  sn1:['counting.quantity','counting.quantity','counting.grouping','counting.quantity'],
  sn2:['counting.quantity','counting.grouping','counting.grouping','counting.parity'],
  sn3:['counting.grouping','counting.grouping','counting.quantity','counting.parity','counting.parity'],
  sn4:['counting.grouping','counting.parity','counting.parity','counting.quantity'],
  'real-pesca':['counting.grouping','counting.quantity','counting.grouping','counting.parity','counting.quantity'],
  mc1:['counting.parity','counting.parity','counting.grouping','counting.quantity'],
  mc2:['counting.parity','counting.grouping','counting.parity','counting.grouping'],
  mc3:['counting.grouping','counting.quantity','counting.parity','counting.grouping'],
  mc4:['counting.quantity','counting.grouping','counting.parity','counting.quantity'],
  'real-luna':['counting.parity','counting.grouping','counting.grouping','counting.quantity'],
  fa1:['numeration.symbols','numeration.symbols','numeration.symbols'],
  fa2:['numeration.symbols','numeration.symbols','numeration.symbols'],
  fa3:['numeration.symbols','numeration.symbols','numeration.symbols'],
  fa4:['numeration.symbols','numeration.symbols','numeration.symbols','numeration.symbols'],
  'real-granero':['numeration.base10','numeration.base10','numeration.base10','numeration.base10'],
  'real-tablilla':['numeration.symbols','numeration.symbols','numeration.symbols','numeration.symbols'],
  dv1:['numeration.base10','numeration.base10','numeration.base10','numeration.base10'],
  dv2:['numeration.place','numeration.place','numeration.place','numeration.place'],
  dv3:['numeration.place','numeration.place','numeration.place','numeration.place'],
  dv4:['numeration.base10','numeration.base10','numeration.base10','numeration.base10'],
  dv5:['numeration.zero','numeration.zero','numeration.zero','numeration.parity'],
  dv6:['numeration.base60','numeration.base60','numeration.base60','numeration.base60'],
  'real-hora':['numeration.base60','numeration.base60','numeration.base60','numeration.base60'],

  'derivadas-1':['calc.tangent','calc.power-rule','calc.power-rule','calc.sum-rule','calc.derivative-evaluation'],
  pe1:['calc.secant-slope','calc.secant-slope','calc.secant-slope','calc.secant-slope'],
  pe2:['calc.average-rate','calc.average-rate','calc.average-rate','calc.average-rate'],
  pe3:['calc.instant-rate','calc.instant-rate','calc.instant-rate','calc.instant-rate'],
  pe4:['calc.tangent','calc.tangent','calc.tangent','calc.tangent'],
  'real-rampa':['calc.secant-slope','calc.secant-slope','calc.average-rate','calc.tangent'],
  li1:['calc.limit-concept','calc.limit-concept','calc.limit-concept','calc.limit-concept'],
  li2:['calc.limit-algebra','calc.limit-algebra','calc.limit-algebra','calc.limit-algebra'],
  li3:['calc.one-sided-limit','calc.one-sided-limit','calc.one-sided-limit','calc.one-sided-limit'],
  li4:['calc.derivative-definition','calc.derivative-definition','calc.derivative-definition','calc.derivative-definition'],
  li5:['calc.differentiability','calc.differentiability','calc.differentiability','calc.differentiability'],
  po1:['calc.power-rule','calc.power-rule','calc.power-rule','calc.power-rule'],
  po2:['calc.constant-rule','calc.sum-rule','calc.sum-rule','calc.sum-rule'],
  po3:['calc.constant-rule','calc.constant-rule','calc.power-rule','calc.power-rule'],
  po4:['calc.derivative-evaluation','calc.tangent-equation','calc.tangent-equation','calc.tangent-equation'],
  'real-area':['calc.power-rule','calc.power-rule','calc.power-rule','calc.area'],
  mo1:['calc.velocity','calc.velocity','calc.velocity','calc.velocity','calc.velocity'],
  mo2:['calc.monotonicity','calc.monotonicity','calc.monotonicity','calc.monotonicity'],
  mo3:['calc.critical-points','calc.critical-points','calc.critical-points','calc.critical-points'],
  mo4:['calc.optimization','calc.optimization','calc.optimization','calc.optimization'],
  mo5:['calc.tangent-equation','calc.tangent-equation','calc.tangent-equation','calc.tangent-equation'],
  di1:['calc.differential','calc.differential','calc.differential','calc.differential'],
  di2:['calc.notation','calc.notation','calc.notation','calc.notation'],
  di3:['calc.differential','calc.differential','calc.differential','calc.differential'],
  di4:['calc.higher-derivative','calc.higher-derivative','calc.higher-derivative','calc.higher-derivative'],
  ca1:['calc.chain-rule','calc.chain-rule','calc.chain-rule','calc.chain-rule'],
  ca2:['calc.chain-rule','calc.chain-rule','calc.chain-rule','calc.chain-rule'],
  ca3:['calc.chain-rule','calc.chain-rule','calc.chain-rule'],
  pr1:['calc.product-rule','calc.product-rule','calc.product-rule','calc.product-rule'],
  pr2:['calc.product-rule','calc.product-rule','calc.product-rule','calc.product-rule'],
  'real-bici':['calc.chain-rule','calc.product-rule','calc.chain-rule','calc.product-rule'],
  in1:['calc.accumulation','calc.accumulation','calc.accumulation','calc.accumulation'],
  in2:['calc.area','calc.area','calc.area','calc.area'],
  in3:['calc.antiderivative','calc.antiderivative','calc.antiderivative','calc.antiderivative'],
  in4:['calc.fundamental-theorem','calc.fundamental-theorem','calc.fundamental-theorem','calc.fundamental-theorem'],
  in5:['calc.definite-integral','calc.definite-integral','calc.definite-integral','calc.definite-integral'],
  'real-piscina':['calc.accumulation','calc.area','calc.fundamental-theorem','calc.definite-integral'],

  // Evaluaciones de jefe: también alimentan el perfil de dominio, aunque no se incluyen en Practicar.
  'boss-conteo':['counting.grouping','counting.quantity','counting.parity','counting.grouping','counting.parity'],
  'boss-uruk':['numeration.symbols','numeration.base10','numeration.symbols','numeration.base60','numeration.symbols'],
  'boss-valor':['numeration.place','numeration.base10','numeration.base60','numeration.place','numeration.parity'],
  'boss-newton':['calc.power-rule','calc.average-rate','calc.secant-slope','calc.tangent','calc.average-rate'],
  'boss-limite':['calc.limit-algebra','calc.derivative-definition','calc.derivative-evaluation','calc.limit-concept','calc.differentiability'],
  'boss-reglas':['calc.power-rule','calc.sum-rule','calc.sum-rule','calc.tangent-equation','calc.tangent-equation'],
  'boss-extremos':['calc.velocity','calc.velocity','calc.critical-points','calc.optimization','calc.tangent-equation'],
  'boss-leibniz':['calc.notation','calc.notation','calc.higher-derivative','calc.differential','calc.notation'],
  'boss-cadena':['calc.chain-rule','calc.chain-rule','calc.product-rule','calc.chain-rule','calc.chain-rule'],
  'boss-integral':['calc.definite-integral','calc.antiderivative','calc.fundamental-theorem','calc.definite-integral','calc.area']
};


// ── Habilidades de las secciones nuevas (Cálculo 8–14 y Álgebra Superior) ──
const EXT=[
 ['calc.quotient-rule','Regla del cociente','Derivación','Cálculo','cociente',['cq1','cq2']],['calc.implicit','Derivación implícita','Derivación','Cálculo','cociente',['ei1','ei2']],['calc.related-rates','Razones relacionadas','Aplicaciones','Cálculo','cociente',['rr1','rr2','real-escalera','boss-cociente']],
 ['calc.exp-log','Exponencial y logaritmo','Funciones trascendentes','Cálculo','trascendentes',['te1','te2','te3','real-interes','boss-trascendentes']],['calc.trig-derivative','Derivadas trigonométricas','Funciones trascendentes','Cálculo','trascendentes',['tg1','tg2']],
 ['calc.concavity','Concavidad y valor medio','Forma de la gráfica','Cálculo','forma',['cv1','cv2']],['calc.lhopital','L’Hôpital y crecimiento','Límites','Cálculo','forma',['lh1','lh2','real-complejidad','boss-forma']],
 ['calc.linearization','Linealización','Aproximación','Cálculo','linealizacion',['la1','la2']],['calc.newton-method','Método de Newton','Aproximación','Cálculo','linealizacion',['nw1','nw2','real-raiz','boss-linealizacion']],
 ['calc.substitution','Integración por sustitución','Técnicas de integración','Cálculo','tecnicas',['su1','su2']],['calc.by-parts','Integración por partes','Técnicas de integración','Cálculo','tecnicas',['ip1','ip2']],['calc.applications-integral','Áreas, volúmenes y valor medio','Técnicas de integración','Cálculo','tecnicas',['ap1','ap2','boss-tecnicas']],
 ['calc.sequences','Sucesiones','Series','Cálculo','series',['se1','se2']],['calc.series','Series y convergencia','Series','Cálculo','series',['sr1','sr2','real-pelota','boss-series']],['calc.taylor','Series de Taylor','Series','Cálculo','series',['ty1','ty2']],
 ['calc.partials','Derivadas parciales','Varias variables','Cálculo','multivariable',['pa1','pa2']],['calc.gradient','Gradiente','Varias variables','Cálculo','multivariable',['gr1','gr2']],['calc.gradient-descent','Descenso de gradiente','Varias variables','Cálculo','multivariable',['dg1','dg2','real-colina','boss-multivariable']],['calc.double-integral','Integrales dobles','Varias variables','Cálculo','multivariable',['ii1']],
 ['alg.logic','Lógica proposicional','Lógica','Álgebra Superior','logica',['lp1','lp2','real-circuito']],['alg.quantifiers','Cuantificadores','Lógica','Álgebra Superior','logica',['cu1','cu2']],['alg.proof','Métodos de demostración','Lógica','Álgebra Superior','logica',['dm1','dm2','boss-logica']],
 ['alg.sets','Conjuntos','Conjuntos y funciones','Álgebra Superior','conjuntos',['cj1','cj2']],['alg.relations','Relaciones de equivalencia','Conjuntos y funciones','Álgebra Superior','conjuntos',['rl1','rl2']],['alg.functions','Funciones y cardinalidad','Conjuntos y funciones','Álgebra Superior','conjuntos',['fn1','fn2','cd1','real-hash','boss-conjuntos']],
 ['alg.induction','Inducción','Inducción y recursión','Álgebra Superior','induccion',['ind1','ind2','ind3','real-hanoi','boss-induccion']],
 ['alg.counting','Reglas de conteo','Combinatoria','Álgebra Superior','combinatoria',['ct1','ct2','real-password']],['alg.binomial','Combinaciones y binomio','Combinatoria','Álgebra Superior','combinatoria',['bn1','bn2']],['alg.pigeonhole','Inclusión–exclusión y palomar','Combinatoria','Álgebra Superior','combinatoria',['pg1','boss-combinatoria']],
 ['alg.divisibility','Divisibilidad y mcd','Teoría de números','Álgebra Superior','divisibilidad',['dz1','dz2']],['alg.euclid','Algoritmo de Euclides y Bézout','Teoría de números','Álgebra Superior','divisibilidad',['eu1']],['alg.primes','Primos y factorización','Teoría de números','Álgebra Superior','divisibilidad',['pm1','boss-divisibilidad']],
 ['alg.congruences','Congruencias','Aritmética modular','Álgebra Superior','modular',['cg1','cg2','real-cifrado']],['alg.inverse','Inversos modulares','Aritmética modular','Álgebra Superior','modular',['iv1']],['alg.rsa','Fermat y RSA','Aritmética modular','Álgebra Superior','modular',['rs1','boss-modular']],
 ['alg.complex','Números complejos','Complejos','Álgebra Superior','complejos',['cx1','cx2','cx3','boss-complejos']],
 ['alg.polynomials','Polinomios y raíces','Polinomios','Álgebra Superior','polinomios',['pl1','pl2','pl3','real-cuadrado','boss-polinomios']],
 ['alg.linear-systems','Sistemas lineales','Matrices','Álgebra Superior','matrices',['mx1','mx2']],['alg.matrices','Matrices y determinantes','Matrices','Álgebra Superior','matrices',['mx3','boss-matrices']]
];
for(const [k,label,area,subject,unit,banks] of EXT){skillCatalog[k]={label,area,subject,unit};for(const b of banks)exerciseSkillMap[b]=Array(5).fill(k)}

// ── Habilidades de la Unidad 3 (El ingeniero y su entorno socioeconómico) ──
const SOC=[
 ['soc.profession','La profesión y el diseño con restricciones','Profesión','El ingeniero y su entorno','profesion',['ps1','ps2','ps3','real-puente','boss-profesion']],
 ['soc.ethics','Ética y códigos profesionales','Ética','El ingeniero y su entorno','etica',['et1','et2']],
 ['soc.responsibility','Responsabilidad, riesgo y tecnología','Ética','El ingeniero y su entorno','etica',['et3','real-lanzamiento','boss-etica']],
 ['soc.markets','Oferta, demanda y elasticidad','Microeconomía','El ingeniero y su entorno','mercados',['me1','me2','real-precio']],
 ['soc.market-structures','Costos y estructuras de mercado','Microeconomía','El ingeniero y su entorno','mercados',['me3','boss-mercados']],
 ['soc.macro','PIB, inflación y comercio','Macroeconomía','El ingeniero y su entorno','macro',['ma1','ma2','ma3','real-inflacion','boss-macro']],
 ['soc.time-value','Valor del dinero en el tiempo','Ingeniería económica','El ingeniero y su entorno','ingeco',['ie1','ie2','real-prestamo']],
 ['soc.project-evaluation','VPN, TIR y evaluación de proyectos','Ingeniería económica','El ingeniero y su entorno','ingeco',['ie3','boss-ingeco']],
 ['soc.accounting','Contabilidad y estados financieros','Contabilidad','El ingeniero y su entorno','contabilidad',['co1','co2','real-balance']],
 ['soc.break-even','Costos, equilibrio y depreciación','Contabilidad','El ingeniero y su entorno','contabilidad',['co3','boss-contabilidad']],
 ['soc.production','Productividad y calidad','Producción','El ingeniero y su entorno','produccion',['pc1','pc2','real-ruta']],
 ['soc.projects','Gestión de proyectos','Producción','El ingeniero y su entorno','produccion',['pc3','boss-produccion']],
 ['soc.sustainability','Desarrollo sostenible y ciclo de vida','Sostenibilidad','El ingeniero y su entorno','sostenible',['sx1','sx2','sx3','real-huella','boss-sostenible']],
 ['soc.innovation','Innovación y tecnología','Innovación','El ingeniero y su entorno','innovacion',['ino1','ino2']],
 ['soc.ip-startups','Propiedad intelectual y emprendimiento','Innovación','El ingeniero y su entorno','innovacion',['ino3','real-runway','boss-innovacion']]
];
SOC.push(['soc.law','Trabajo, contratos y propiedad intelectual','Derecho','El ingeniero y su entorno','derecho',['dr1','dr2','real-nomina']],
 ['soc.standards-admin','Normas, calidad y administración','Derecho','El ingeniero y su entorno','derecho',['dr3','dr4','boss-derecho']]);
for(const [k,label,area,subject,unit,banks] of SOC){skillCatalog[k]={label,area,subject,unit};for(const b of banks)exerciseSkillMap[b]=Array(5).fill(k)}

// Habilidades de Geometría Analítica (Unidad 4).
['Coordenadas y lugares geométricos','Curvas polares','Álgebra vectorial','Rectas y planos','Curvas en el espacio','Superficies'].forEach((label,i)=>{
  const k=`ga.${i+1}`;skillCatalog[k]={label,area:'Geometría analítica',subject:'Geometría Analítica',unit:'geometria'};exerciseSkillMap[`ga${i+1}`]=exerciseSkillMap[`boss-ga${i+1}`]=Array(8).fill(k);
});

// Habilidades de Física (Unidad 5).
['Cinemática','Leyes de Newton','Trabajo y energía','Momento e impulso','Rotación y torque','Oscilaciones'].forEach((label,i)=>{
  const k=`fi.${i+1}`;skillCatalog[k]={label,area:'Mecánica',subject:'Física',unit:'fisica'};exerciseSkillMap[`fi${i+1}`]=exerciseSkillMap[`boss-fi${i+1}`]=Array(8).fill(k);
});

// Habilidades de Programación I (Unidad 6).
['Algoritmos','Variables y tipos','Condicionales','Ciclos','Funciones','Arreglos y cadenas'].forEach((label,i)=>{
  const k=`pr.${i+1}`;skillCatalog[k]={label,area:'Programación',subject:'Programación I',unit:'programacion'};exerciseSkillMap[`prog${i+1}`]=exerciseSkillMap[`boss-pr${i+1}`]=exerciseSkillMap[`code-pr${i+1}`]=Array(8).fill(k);
});

export const skillForExercise=(lessonId,index)=>exerciseSkillMap[lessonId]?.[index]||`lesson.${lessonId}`;
export const skillDefinition=id=>skillCatalog[id]||{label:`Tema ${String(id).replace(/^lesson\./,'').replace(/[-_]/g,' ')}`,area:'Tema por clasificar',subject:'Programa actual',unit:null};

['Sistemas lineales','Espacios vectoriales','Valores propios','Matrices e inversas','Ortogonalidad','Determinantes','Valores singulares','Transformaciones lineales'].forEach((label,i)=>{
  const k=`al.${i+1}`;skillCatalog[k]={label,area:'Matemáticas',subject:'Álgebra Lineal',unit:'algebra-lineal'};exerciseSkillMap[`al${i+1}`]=exerciseSkillMap[`boss-al${i+1}`]=k;
});
