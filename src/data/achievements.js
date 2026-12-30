// Catálogo de logros (estilo Geometry Dash). Dos formas de definirlos:
//  · fam(): familia de niveles sobre un contador  -> key (ver features/achievements/stats.js) + umbral n
//  · one(): logro único con test(st, ctx)          -> ctx = {ev, now, hp, practice, ms, ...} del evento que lo dispara
// d = dificultad (0 Fácil … 5 Élite). secret = oculto hasta desbloquearlo.
import {LEAGUES} from './leagues.js';

export const DIFFS=[
  {k:'easy',  n:'Fácil',   gems:5,   c:'#4cc9f0'},
  {k:'normal',n:'Normal',  gems:10,  c:'#58cc02'},
  {k:'hard',  n:'Difícil', gems:20,  c:'#ffc800'},
  {k:'harder',n:'Extremo', gems:40,  c:'#ff8a1c'},
  {k:'insane',n:'Insano',  gems:75,  c:'#ff4fa3'},
  {k:'elite', n:'Élite',   gems:150, c:'#a855f7'}
];
export const CATS=[
  {k:'lessons',n:'Lecciones',icon:'📚'},{k:'acc',n:'Precisión',icon:'🎯'},{k:'xp',n:'XP y combos',icon:'⚡'},
  {k:'habit',n:'Constancia',icon:'🔥'},{k:'league',n:'Ligas',icon:'🛡️'},{k:'quests',n:'Desafíos',icon:'🎁'},
  {k:'gems',n:'Gemas',icon:'💎'},{k:'hearts',n:'Vidas',icon:'❤️'},{k:'ai',n:'Tutor IA',icon:'🤖'},
  {k:'types',n:'Ejercicios',icon:'🧩'},{k:'time',n:'Tiempo',icon:'🕒'},{k:'explore',n:'Exploración',icon:'🧭'},
  {k:'meta',n:'Colección',icon:'🏆'},{k:'secret',n:'Secretos',icon:'🕵️'}
];

const fmt=n=>n.toLocaleString('es-MX');
const P=(n,a,b)=>fmt(n)+' '+(n===1?a:b);
const hm=n=>n<60?P(n,'minuto','minutos'):n===60?'1 hora':fmt(n/60)+' horas';
export const ACH=[];
const fam=(cat,key,desc,rows)=>rows.forEach(([n,name,d])=>ACH.push({id:key+'_'+n,cat,key,n,name,desc:desc(n),d}));
const one=(cat,id,name,desc,d,test,o={})=>ACH.push({id,cat,name,desc,d,test,...o});
const secret=(id,name,desc,d,test)=>one('secret',id,name,desc,d,test,{secret:true});
const onDay=(m,day)=>(s,x)=>x.ev==='lesson'&&x.now.getMonth()===m-1&&x.now.getDate()===day;

/* ───────── Lecciones ───────── */
fam('lessons','les',n=>n===1?'Completa tu primera lección':'Completa '+P(n,'lección','lecciones'),[
 [1,'Primera derivada',0],[3,'Calentamiento',0],[5,'Mano abierta',0],[10,'Decena de límites',1],[15,'Quince y contando',1],[25,'Cuarto de siglo',1],
 [40,'Cuarenta fluxiones',2],[60,'Sesenta y sumando',2],[80,'Ochenta pendientes',2],[100,'Centenario',2],[150,'Siglo y medio',3],[200,'Doble centenario',3],
 [300,'Trescientos espartanos',3],[400,'Cuatrocientos golpes',4],[500,'Medio millar',4],[750,'Tres cuartos de millar',4],[1000,'Mil y una derivadas',5]]);
fam('lessons','perf',n=>'Completa '+P(n,'lección sin errores','lecciones sin errores'),[
 [1,'Impecable',0],[3,'Trío perfecto',0],[5,'Cinco estrellas',1],[10,'Diez de diez',1],[20,'Sin una mancha',2],[35,'Pulcritud',2],
 [50,'Medio centenar de oro',3],[75,'Setenta y cinco quilates',3],[100,'Cien por cien',4],[150,'Perfeccionista',4],[250,'Obsesión matemática',5],[500,'Platónico',5]]);
fam('lessons','path',n=>'Completa '+P(n,'lección del camino','lecciones del camino'),[
 [1,'Pisando el camino',0],[5,'Caminante',0],[10,'Senderista',1],[25,'Peregrino del cálculo',1],[50,'Explorador de unidades',2],[100,'Cartógrafo de derivadas',3]]);
fam('lessons','prac',n=>'Completa '+P(n,'práctica','prácticas'),[
 [1,'A repasar',0],[5,'Hábito de repaso',0],[10,'Memoria de elefante',1],[25,'Repaso diario',1],[50,'Gimnasio mental',2],[100,'Rata de biblioteca',3],[250,'Bibliotecario mayor',4],[500,'Arconte de la memoria',5]]);
fam('lessons','sprint',n=>'Completa '+P(n,'lección sin errores','lecciones sin errores')+' en menos de 30 segundos',[
 [1,'Relámpago',2],[5,'Cuenta regresiva',3],[10,'Velocista',3],[25,'Turbo',4],[50,'Más rápido que la luz',5]]);
fam('lessons','bps',n=>'Encadena '+P(n,'lección perfecta','lecciones perfectas')+' seguidas',[
 [2,'Doblete',1],[3,'Hat-trick',1],[5,'Racha dorada',2],[7,'Siete vidas',2],[10,'Decatlón',3],[15,'Cuarto de hora perfecto',3],[20,'Veinte sin fallo',4],[30,'Sin red',4],[50,'Intocable',5],[100,'Dios del cálculo',5]]);

/* ───────── Precisión ───────── */
fam('acc','ok',n=>'Responde bien '+P(n,'ejercicio','ejercicios'),[
 [1,'Primer acierto',0],[10,'Calentando dedos',0],[25,'Cuarto de ciento',0],[50,'Mitad del cien',1],[100,'Cien aciertos',1],[250,'Puntería',2],
 [500,'Francotirador',2],[1000,'Millar',3],[2500,'Dos mil quinientos',3],[5000,'Cinco mil veces correcto',4],[10000,'Diez mil aciertos',5]]);
fam('acc','ft',n=>'Acierta '+P(n,'ejercicio','ejercicios')+' a la primera',[
 [5,'Buen ojo',0],[25,'Instinto',1],[50,'Corazonada',1],[100,'Intuición matemática',2],[250,'Vidente',2],[500,'Oráculo',3],[1000,'Sin dudar',3],[2500,'Mente de Gauss',4],[5000,'Pitia de Delfos',5]]);
fam('acc','retry',n=>'Acierta '+P(n,'ejercicio','ejercicios')+' después de haberlo fallado',[
 [1,'Segunda oportunidad',0],[5,'Reintento',0],[10,'Cabeza dura',1],[25,'Resiliente',1],[50,'Nunca me rindo',2],[100,'Fénix',3],[250,'Inmortal',4]]);
fam('acc','fast',n=>'Acierta '+P(n,'ejercicio','ejercicios')+' a la primera en menos de 6 segundos',[
 [1,'Rápido',0],[5,'Reflejos',0],[10,'Dedos veloces',1],[25,'Mente ágil',1],[50,'Calculadora humana',2],[100,'Como el rayo',3],[250,'Supersónico',4],[500,'Velocidad warp',5]]);

/* ───────── XP y combos ───────── */
fam('xp','xp',n=>'Gana '+fmt(n)+' XP en total',[
 [10,'Primeras chispas',0],[50,'Cincuenta rayos',0],[100,'Centella',0],[250,'Descarga',1],[500,'Tormenta eléctrica',1],[1000,'Mil voltios',2],[1500,'Alta tensión',2],[2500,'Central eléctrica',2],
 [4000,'Reactor',3],[6000,'Supernova menor',3],[8000,'Fusión',3],[10000,'Fisión nuclear',4],[15000,'Cuásar',4],[20000,'Antimateria pura',5],[30000,'Energía oscura',5],[50000,'Big Bang',5]]);
fam('xp','bonus',n=>'Gana '+fmt(n)+' XP en bonos por combo',[
 [5,'Primer combo',0],[15,'Combo triple',1],[30,'Racha de bonos',1],[60,'Cazador de bonos',1],[100,'Cien de combo',2],[200,'Maestro del combo',2],[400,'Combo sostenido',3],[800,'Ola de combos',3],[1500,'Tsunami de bonos',4],[3000,'Reina del combo',5]]);
fam('xp','mxc',n=>'Encadena '+P(n,'acierto','aciertos')+' a la primera sin fallar',[
 [3,'Triple',0],[5,'Pentagrama',1],[8,'Octeto',1],[10,'Combo de diez',2],[15,'Quince seguidos',2],[20,'Veinte sin soltar',3],[25,'Veinticinco al hilo',3],[30,'Treinta sin respirar',3],
 [40,'Cuarenta ladrones',4],[50,'Medio centenar al hilo',4],[75,'Imparable',4],[100,'Cien seguidos',5],[150,'Sobrehumano',5]]);
fam('xp','bd',n=>'Gana '+fmt(n)+' XP en un solo día',[
 [20,'Meta diaria',0],[50,'Día productivo',0],[100,'Día intenso',1],[150,'Día de estudio',1],[250,'Maratón de XP',2],[400,'Sin freno',3],[600,'Día legendario',4],[1000,'Mil XP en un día',5]]);
fam('xp','bl',n=>'Completa '+P(n,'lección','lecciones')+' en un solo día',[
 [1,'Lección del día',0],[3,'Tres al hilo',0],[5,'Cinco al día',1],[8,'Ocho horas de cálculo',2],[12,'Docena',3],[20,'Veinte en un día',4],[30,'Insomnio matemático',5],[50,'Cincuenta lecciones en 24 h',5]]);
fam('xp','bw',n=>'Gana '+fmt(n)+' XP en una sola semana',[
 [100,'Semana arrancando',0],[250,'Semana sólida',1],[500,'Semana ejemplar',1],[1000,'Semana de campeón',2],[2000,'Semana colosal',3],[3500,'Semana mítica',4],[5000,'Semana imposible',5]]);

/* ───────── Constancia ───────── */
fam('habit','bs',n=>'Alcanza una racha de '+P(n,'día','días'),[
 [2,'Dos días seguidos',0],[3,'Tres en raya',0],[5,'Semana laboral',0],[7,'Una semana en llamas',1],[10,'Diez días de fuego',1],[14,'Quincena ardiente',1],[21,'Hábito formado',2],[30,'Un mes sin parar',2],
 [45,'Mes y medio',2],[60,'Dos meses de fuego',3],[90,'Trimestre ardiente',3],[100,'Cien días de gloria',3],[150,'Cinco meses',3],[200,'Doscientos soles',4],[250,'Cuarto de millar',4],
 [300,'Trescientos días',4],[365,'Un año entero',5],[500,'Quinientos días',5],[730,'Bienio',5],[1000,'Mil días y una noche',5]]);
fam('habit','days',n=>n===1?'Estudia tu primer día':'Estudia '+P(n,'día','días')+' en total',[
 [1,'Día uno',0],[5,'Cinco días',0],[10,'Diez días',0],[20,'Veinte jornadas',1],[30,'Mes de estudio',1],[50,'Cincuenta jornadas',1],[75,'Tres cuartos de cien',2],[100,'Cien días de cálculo',2],
 [150,'Ciento cincuenta días',3],[200,'Doscientas jornadas',3],[365,'Vuelta al Sol',4],[500,'Medio millar de días',5]]);
fam('habit','wkc',n=>'Estudia en '+P(n,'semana distinta','semanas distintas'),[
 [1,'Semana uno',0],[4,'Cuatro semanas',1],[8,'Ocho semanas',1],[13,'Un trimestre',2],[26,'Medio año',3],[52,'Cincuenta y dos semanas',4]]);
fam('habit','mo',n=>'Estudia en '+P(n,'mes distinto','meses distintos'),[
 [1,'Mes uno',0],[2,'Segundo mes',1],[3,'Trimestre',1],[6,'Semestre',2],[12,'Año completo',4]]);

/* ───────── Ligas ───────── */
const LGN=['De papel a plástico','Maderero','Curtido','Transparencia','Conductor','Medalla de bronce','Voluntad de hierro','Lengua de plata','Fiebre del oro','Presión y carbono','Verde esperanza','Maestría','Campeón','Titán','Leyenda viva','Aniquilación'];
const LGD=[0,0,0,1,1,1,2,2,2,3,3,3,4,4,5,5];
LEAGUES.slice(1).forEach((l,k)=>ACH.push({id:'lg_'+(k+1),cat:'league',key:'lg',n:k+1,name:LGN[k],desc:'Asciende a la liga '+l.name,d:LGD[k]}));
fam('league','top5',n=>'Llega al top 5 de la clasificación semanal en '+P(n,'semana','semanas'),[[1,'Zona de ascenso',0],[5,'Ascensor',1],[10,'Habitual del top 5',2]]);
fam('league','top3',n=>'Llega al top 3 de la clasificación semanal en '+P(n,'semana','semanas'),[[1,'Podio',1],[5,'Podio frecuente',2],[10,'Eterno finalista',3]]);
fam('league','top1',n=>'Llega al primer puesto de la clasificación semanal en '+P(n,'semana','semanas'),[[1,'Primer puesto',2],[3,'Tricorona',3],[5,'Dinastía',4],[10,'Dueño de la liga',4],[25,'Rey eterno',5]]);

/* ───────── Desafíos ───────── */
fam('quests','dq',n=>'Completa '+P(n,'desafío del día','desafíos del día'),[
 [1,'Misión cumplida',0],[3,'Tres misiones',0],[5,'Cinco hechas',0],[10,'Cazarrecompensas',1],[20,'Veinte retos',1],[30,'Un mes de retos',1],[50,'Medio centenar de retos',2],[75,'Misionero',2],
 [100,'Cien desafíos',3],[150,'Desafiante',3],[250,'Aventurero',4],[365,'Retos del año',4],[500,'Leyenda de las misiones',5]]);
fam('quests','dqd',n=>'Completa los 3 desafíos del día en '+P(n,'día','días'),[
 [1,'Tres de tres',1],[3,'Triple corona',1],[7,'Semana redonda',2],[14,'Quincena perfecta',2],[30,'Mes de tres coronas',3],[60,'Dos meses de corona',4],[100,'Cien coronas',5],[200,'Emperador de desafíos',5]]);
fam('quests','chest',n=>'Abre '+P(n,'cofre','cofres')+' de desafíos',[
 [1,'Primer cofre',0],[5,'Pirata aprendiz',0],[10,'Buscatesoros',1],[25,'Saqueador',1],[50,'Capitán pirata',2],[100,'Dragón del tesoro',3],[250,'Rey de los cofres',4]]);
fam('quests','mon',n=>'Completa '+P(n,'desafío mensual','desafíos mensuales'),[
 [1,'Medalla de mes',1],[2,'Doble medalla',1],[3,'Trimestre de medallas',2],[6,'Semestre dorado',3],[12,'Año de medallas',4],[24,'Dos años de gloria',5]]);

/* ───────── Gemas ───────── */
fam('gems','gem',n=>'Gana '+fmt(n)+' 💎 en total',[
 [10,'Brillito',0],[50,'Puñado de gemas',0],[100,'Cien gemas',0],[250,'Alcancía',1],[500,'Tesorero',1],[1000,'Mil gemas',2],[2000,'Joyero',2],[5000,'Dragón codicioso',3],[10000,'Rey Midas',4],[25000,'Fort Knox',5]]);

/* ───────── Vidas ───────── */
fam('hearts','bad',n=>n===1?'Falla un ejercicio':'Falla '+P(n,'ejercicio','ejercicios'),[
 [1,'Errar es humano',0],[10,'Aprendiendo a golpes',0],[25,'Ensayo y error',0],[50,'Experimentador',1],[100,'Cien tropiezos',1],[250,'Perseverante',1],[500,'Maestro del error',2],[1000,'Mil formas de no hacerlo',2]]);
fam('hearts','zero',n=>'Quédate sin vidas '+(n===1?'una vez':n+' veces'),[[1,'Corazón roto',0],[3,'Sin aliento',1],[10,'Cementerio de corazones',2],[25,'Muerte y resurrección',3]]);
fam('hearts','refill',n=>'Recupera '+P(n,'vida','vidas')+' practicando',[
 [1,'Primeros auxilios',0],[5,'Botiquín',0],[10,'Enfermero',1],[25,'Médico de cabecera',1],[50,'Cirujano',2],[100,'Curandero supremo',3]]);

/* ───────── Tutor IA ───────── */
fam('ai','ai',n=>n===1?'Hazle una pregunta al tutor IA':'Hazle '+P(n,'pregunta','preguntas')+' al tutor IA',[
 [1,'Hola, tutor',0],[3,'Tres dudas',0],[5,'Alumno curioso',0],[10,'Aprendiz',1],[25,'Pupilo aplicado',1],[50,'Discípulo',2],[100,'Alumno estrella',2],[250,'Sócrates te saluda',3],[500,'Maestro y alumno',4]]);

/* ───────── Tipos de ejercicio ───────── */
fam('types','t_mc',n=>'Acierta '+P(n,'ejercicio','ejercicios')+' de opción múltiple',[[1,'Elige y acierta',0],[10,'Opción correcta',0],[50,'Tic, tic, tic',1],[150,'Rey del test',2],[400,'Selección natural',3]]);
fam('types','t_type',n=>'Escribe bien '+P(n,'respuesta','respuestas'),[[1,'Manos a la obra',0],[10,'Mecanógrafo',0],[50,'Escriba',1],[150,'Copista de derivadas',2],[400,'Máquina de escribir',3]]);
fam('types','t_order',n=>'Ordena bien los pasos '+P(n,'vez','veces'),[[1,'Todo en orden',0],[10,'Ordenado',0],[50,'Arquitecto de pasos',1],[150,'Pensamiento lógico',2],[400,'Orden y progreso',3]]);
fam('types','t_slide',n=>'Acierta '+P(n,'ejercicio','ejercicios')+' con la gráfica interactiva',[[1,'Desliza y acierta',0],[10,'Pendiente resbaladiza',0],[50,'Tangente a mano',1],[150,'Pulso de cirujano',2],[400,'Maestro del deslizador',3]]);
one('types','ty_all','Navaja suiza','Acierta al menos un ejercicio de cada tipo',1,s=>['t_mc','t_type','t_order','t_slide'].every(k=>(s.c[k]||0)>=1));
one('types','ty_pro','Polivalente','Acierta 50 ejercicios de cada tipo',3,s=>['t_mc','t_type','t_order','t_slide'].every(k=>(s.c[k]||0)>=50));

/* ───────── Tiempo ───────── */
fam('time','min',n=>'Aprende durante '+hm(n)+' en total',[
 [5,'Cinco minutos de fama',0],[15,'Cuarto de hora',0],[30,'Media hora',0],[60,'Una hora',1],[120,'Dos horas',1],[300,'Cinco horas',1],[600,'Diez horas',2],[1000,'Mil minutos',2],
 [2000,'Dos mil minutos',3],[3000,'Cincuenta horas',3],[6000,'Cien horas',4],[12000,'Doscientas horas',4],[30000,'Quinientas horas',5],[60000,'Mil horas de práctica',5]]);
fam('time','dawn',n=>'Completa '+P(n,'lección','lecciones')+' entre las 4:00 y las 6:59',[[1,'Madrugador',0],[10,'Gallo de la mañana',2],[50,'Amanecer eterno',3]]);
fam('time','night',n=>'Completa '+P(n,'lección','lecciones')+' entre las 23:00 y las 3:59',[[1,'Noctámbulo',0],[10,'Búho nocturno',2],[50,'Vampiro matemático',3]]);
fam('time','wknd',n=>'Estudia '+P(n,'día','días')+' de fin de semana',[[1,'Finde productivo',0],[5,'Sábados de cálculo',1],[10,'Fines de semana enteros',2],[25,'Domingos de derivadas',3],[52,'Un año de findes',4]]);

/* ───────── Exploración ───────── */
const seen=k=>s=>!!s.seen[k];
one('explore','v_prac','Rumbo al gimnasio','Visita la sección Practicar',0,seen('practice'));
one('explore','v_lg','Vistazo a las ligas','Visita la sección Ligas',0,seen('leagues'));
one('explore','v_ch','Cazador de desafíos','Visita la sección Desafíos',0,seen('challenges'));
one('explore','v_ach','Mirando trofeos','Visita la sección Logros',0,seen('achievements'));
one('explore','v_all','Turista','Visita todas las secciones de la app',0,s=>['learn','practice','leagues','challenges','achievements'].every(k=>s.seen[k]));
fam('explore','egg',n=>'Descubre '+P(n,'secreto escondido','secretos escondidos')+' en los mundos',[[1,'Ojo de halcón',0],[5,'Cazador de secretos',1],[10,'Arqueólogo curioso',2],[20,'Guardián de los misterios',3]]);
fam('explore','mute',n=>'Cambia el sonido '+P(n,'vez','veces'),[[1,'Silencio, por favor',0],[5,'Ni un sonido',0],[10,'Interruptor loco',1]]);

/* ───────── Colección ───────── */
fam('meta','ach',n=>'Desbloquea '+P(n,'logro','logros'),[
 [10,'Coleccionista',0],[25,'Cazalogros',1],[50,'Medio centenar de logros',1],[75,'Vitrina llena',2],[100,'Cien logros',2],[150,'Museo de trofeos',3],[200,'Doscientos trofeos',3],
 [250,'Salón de la fama',4],[300,'Trescientos logros',4],[350,'Casi completo',5],[400,'Completista',5]]);
one('meta','plat','Platino absoluto','Desbloquea todos los demás logros',5,s=>Object.keys(s.ach).length>=ACH.length-1);

/* ───────── Secretos ───────── */
secret('s_zero','Hora cero','Completa una lección entre las 00:00 y las 00:09',2,(s,x)=>x.ev==='lesson'&&x.now.getHours()===0&&x.now.getMinutes()<10);
secret('s_pi','Pastel de π','Completa una lección el 14 de marzo, día de π',1,onDay(3,14));
secret('s_euler','Cumpleaños de Euler','Completa una lección el 15 de abril, cuando nació Euler',1,onDay(4,15));
secret('s_newton','Manzana de enero','Completa una lección el 4 de enero, cumpleaños de Newton',1,onDay(1,4));
secret('s_leib','Brindis por Leibniz','Completa una lección el 1 de julio, cumpleaños de Leibniz',1,onDay(7,1));
secret('s_ny','Propósito de año nuevo','Completa una lección el 1 de enero',1,onDay(1,1));
secret('s_xmas','Ecuación navideña','Completa una lección el 25 de diciembre',1,onDay(12,25));
secret('s_muertos','Ofrenda de conocimiento','Completa una lección el 2 de noviembre',1,onDay(11,2));
secret('s_grito','¡Viva el cálculo!','Completa una lección el 15 o el 16 de septiembre',1,(s,x)=>onDay(9,15)(s,x)||onDay(9,16)(s,x));
secret('s_hall','Truco o derivada','Completa una lección el 31 de octubre',1,onDay(10,31));
secret('s_leap','Año bisiesto','Completa una lección un 29 de febrero',3,onDay(2,29));
secret('s_fri','Viernes 13 sin miedo','Completa una lección un viernes 13',2,(s,x)=>x.ev==='lesson'&&x.now.getDay()===5&&x.now.getDate()===13);
secret('s_stub','Terco como mula','Acierta un ejercicio después de fallarlo 3 veces',1,s=>(s.c.stub||0)>=1);
secret('s_thread','Por los pelos','Termina una lección con una sola vida',2,s=>(s.c.thread||0)>=1);
secret('s_revive','Resurrección','Completa una práctica estando sin vidas',2,s=>(s.c.revive||0)>=1);
secret('s_muted','Modo sigilo','Completa una lección con el sonido silenciado',1,s=>(s.c.muted||0)>=1);
secret('s_triple','Triplete','Completa 3 lecciones sin errores en un mismo día',2,s=>(s.dc.perf||0)>=3);
secret('s_chat','Pregunta tras pregunta','Haz 5 preguntas al tutor IA en una misma lección',1,s=>(s.la||0)>=5);
secret('s_flash','Reflejos felinos','Completa una lección acertando todo a la primera en menos de 6 s por ejercicio',4,s=>(s.c.flash||0)>=1);
secret('s_slow','Siesta matemática','Completa una lección que dure más de 10 minutos',1,(s,x)=>x.ev==='lesson'&&x.ms>600000);
secret('s_blink','Pura suerte','Acierta a la primera un ejercicio en menos de 1,5 segundos',3,s=>(s.c.blink||0)>=1);
secret('s_back7','El hijo pródigo','Vuelve a estudiar tras 7 días de ausencia',1,s=>(s.c.back7||0)>=1);
secret('s_back30','Lázaro del cálculo','Vuelve a estudiar tras 30 días de ausencia',2,s=>(s.c.back30||0)>=1);
secret('s_logo','Toc, toc','Toca el logo 10 veces',0,s=>(s.c.logo||0)>=10);
secret('s_apple','Manzana en la cabeza','Busca «manzana» en la sección Logros',0,s=>(s.c.apple||0)>=1);
secret('s_all3','Triple cofre','Abre los 3 cofres de desafíos en un mismo día',1,s=>Object.keys(s.dq.got||{}).length>=3);
[[42,'La respuesta',0],[314,'Constante circular',1],[1337,'Élite de verdad',2],[1414,'Raíz de dos',2],[1618,'Proporción áurea',2],[2718,'Número de Euler',3],[3141,'Pi en grande',3]]
 .forEach(([n,name,d])=>secret('s_xp'+n,name,'Alcanza '+fmt(n)+' XP en total',d,s=>s.xp>=n));
[[6,'Primer número perfecto',0,'perfecto'],[28,'Segundo número perfecto',1,'perfecto'],[496,'Tercer número perfecto',4,'perfecto'],[34,'Fibonacci 34',1,'de Fibonacci'],[89,'Fibonacci 89',2,'de Fibonacci'],[233,'Fibonacci 233',3,'de Fibonacci']]
 .forEach(([n,name,d,k])=>secret('s_n'+n,name,'Completa '+n+' lecciones: un número '+k,d,s=>(s.c.les||0)>=n));
