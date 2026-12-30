// Módulo curricular compartible: «El ingeniero y su entorno socioeconómico» (Unidad 3 de Ingeniería en Computación, Etapa 1).
// Referencias: ABET 2027–2028 (resultados 2 y 4), UNAM Facultad de Ingeniería plan 2016 (Introducción a la Economía, Finanzas en la
// Ingeniería en Computación, Ética Profesional, Ciencia, Tecnología y Sociedad) y Stanford (Technology in Society; CS 182).
// Ver docs/curriculo-unidad-3.md para la trazabilidad y las limitaciones.
const L=(id,icon,title,p,k)=>({id,icon,title,kind:'lessons',lessons:Array.from({length:k},(_,i)=>p+(i+1))});
const LS=(id,icon,title,lessons)=>({id,icon,title,kind:'lessons',lessons});
const R=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'real'});
const B=(id,icon,title,lessonId)=>({id,icon,title,lessonId,kind:'boss'});
const withIntro=(node,lessonId)=>({...node,intro:{lessonId}});
import './exercises-society.js';

export const societyModule={
  id:'ingeniero-sociedad',name:'El ingeniero y su entorno socioeconómico',area:'Ingeniería y sociedad',
  units:[
    {id:'profesion',title:'La ingeniería y su profesión',color:'#c9763b',dark:'#a05a28',world:'coalbrookdale',boss:{name:'Titán de Hierro Fundido',title:'Jefe final · Coalbrookdale'},place:'Coalbrookdale, Shropshire (Reino Unido) · 1779',hero:'Thomas Telford y los forjadores del Severn',
     note:'El Puente de Hierro (1779) es la primera gran obra de hierro fundido; en 1818 nace la primera sociedad profesional de ingenieros.',
     nodes:[withIntro(L('sc1a','⚙️','La ingeniería y sus restricciones','ps',2),'society-intro-profesion'),LS('sc1b','🏛️','La profesión hoy',['ps3']),R('sc1r','🌉','Práctica: el factor de seguridad','real-puente'),B('sc1j','👹','Jefe final: Titán de Hierro Fundido','boss-profesion')]},
    {id:'etica',title:'Ética y responsabilidad profesional',color:'#d9534f',dark:'#b03a37',world:'kennedy',boss:{name:'Guardián de la Cuenta Atrás',title:'Jefe final · Centro Espacial Kennedy'},place:'Centro Espacial Kennedy, Florida · enero de 1986',hero:'Roger Boisjoly',
     note:'El 28 de enero de 1986 el Challenger se desintegra; ingenieros habían advertido del riesgo del frío en los sellos.',
     nodes:[withIntro(L('sc2a','🧭','Dilemas éticos y códigos','et',2),'society-intro-etica'),LS('sc2b','🛡️','Responsabilidad y tecnología',['et3']),R('sc2r','🚀','Práctica: ¿lanzar o no lanzar?','real-lanzamiento'),B('sc2j','👹','Jefe final: Guardián de la Cuenta Atrás','boss-etica')]},
    {id:'mercados',title:'Mercados, costos y precios',color:'#f0a030',dark:'#c9801c',world:'soho',boss:{name:'Coloso de la Demanda',title:'Jefe final · Soho'},place:'Soho, Birmingham (Reino Unido) · 1776',hero:'Matthew Boulton y James Watt',
     note:'En 1775 Boulton y Watt se asocian para vender máquinas de vapor; en 1776 Adam Smith publica «La riqueza de las naciones».',
     nodes:[withIntro(L('sc3a','⚖️','Oferta, demanda y elasticidad','me',2),'society-intro-mercados'),LS('sc3b','🏭','Estructuras de mercado',['me3']),R('sc3r','🔥','Práctica: cobrar por el ahorro','real-precio'),B('sc3j','👹','Jefe final: Coloso de la Demanda','boss-mercados')]},
    {id:'macro',title:'Economía nacional y global',color:'#4c8bf5',dark:'#3569c9',world:'brettonwoods',boss:{name:'Titán del Patrón Oro',title:'Jefe final · Bretton Woods'},place:'Bretton Woods, New Hampshire (EE. UU.) · julio de 1944',hero:'John Maynard Keynes y Harry Dexter White',
     note:'En julio de 1944, delegados de 44 naciones diseñan el orden monetario de posguerra y crean el FMI y el Banco Mundial.',
     nodes:[withIntro(L('sc4a','📊','PIB, crecimiento y medición','ma',2),'society-intro-macro'),LS('sc4b','🌐','Inflación, comercio y empleo',['ma3']),R('sc4r','🛒','Práctica: salario real e inflación','real-inflacion'),B('sc4j','👹','Jefe final: Titán del Patrón Oro','boss-macro')]},
    {id:'ingeco',title:'Ingeniería económica',color:'#2eb872',dark:'#228f58',world:'pisa',boss:{name:'Hidra del Interés Compuesto',title:'Jefe final · Pisa'},place:'Pisa, Italia · 1202',hero:'Leonardo de Pisa (Fibonacci)',
     note:'En 1202 el Liber Abaci lleva a Europa los números indoarábigos y propone problemas de intereses y cambio de monedas.',
     nodes:[withIntro(L('sc5a','⏳','Valor del dinero en el tiempo','ie',2),'society-intro-ingeco'),LS('sc5b','📈','Evaluar proyectos: VPN y TIR',['ie3']),R('sc5r','🏦','Práctica: el costo de un préstamo','real-prestamo'),B('sc5j','👹','Jefe final: Hidra del Interés Compuesto','boss-ingeco')]},
    {id:'contabilidad',title:'Contabilidad y finanzas de la empresa',color:'#8e6bd8',dark:'#6f4fb5',world:'venecia',boss:{name:'Gran Libro Mayor',title:'Jefe final · Venecia'},place:'Venecia, Italia · 1494',hero:'Luca Pacioli',
     note:'En 1494 Pacioli publica en Venecia la Summa, con la primera descripción impresa de la contabilidad por partida doble.',
     nodes:[withIntro(L('sc6a','📒','Partida doble y balance','co',2),'society-intro-contabilidad'),LS('sc6b','⚙️','Costos, equilibrio y depreciación',['co3']),R('sc6r','🧾','Práctica: el balance de una startup','real-balance'),B('sc6j','👹','Jefe final: Gran Libro Mayor','boss-contabilidad')]},
    {id:'produccion',title:'Producción, calidad y proyectos',color:'#e8a33d',dark:'#c2822a',world:'highland',boss:{name:'Autómata de la Línea',title:'Jefe final · Highland Park'},place:'Highland Park, Míchigan (EE. UU.) · 1913',hero:'Henry Ford y los obreros de la línea',
     note:'En 1913 la línea móvil de montaje reduce de unas 12 horas a menos de 2 el armado de un chasis del Modelo T.',
     nodes:[withIntro(L('sc7a','🏭','Productividad y cuellos de botella','pc',2),'society-intro-produccion'),LS('sc7b','🗓️','Gestión de proyectos',['pc3']),R('sc7r','🚗','Práctica: la línea y la ley de Little','real-ruta'),B('sc7j','👹','Jefe final: Autómata de la Línea','boss-produccion')]},
    {id:'sostenible',title:'Sostenibilidad e impacto social',color:'#00a88f',dark:'#007f6c',world:'londres',boss:{name:'Leviatán del Támesis',title:'Jefe final · Londres'},place:'Londres, Reino Unido · 1858',hero:'Joseph Bazalgette y John Snow',
     note:'El «Gran Hedor» de 1858 empuja a Londres a construir un sistema de alcantarillado que cambió la salud pública.',
     nodes:[withIntro(L('sc8a','🌍','Desarrollo sostenible','sx',2),'society-intro-sostenible'),LS('sc8b','🚰','Ingeniería, salud y sociedad',['sx3']),R('sc8r','🔌','Práctica: la huella de un servidor','real-huella'),B('sc8j','👹','Jefe final: Leviatán del Támesis','boss-sostenible')]},
    {id:'innovacion',title:'Innovación, propiedad intelectual y emprendimiento',color:'#5b6bd8',dark:'#3f4cb0',world:'paloalto',boss:{name:'Titán del Silicio',title:'Jefe final · Palo Alto'},place:'Palo Alto, California (EE. UU.) · 1939–1965',hero:'Gordon Moore, Bill Hewlett y David Packard',
     note:'De un garaje en 1939 a la ley de Moore en 1965: así nació la industria de los semiconductores y el software en California.',
     nodes:[withIntro(L('sc9a','💡','Innovación, tecnología y trabajo','ino',2),'society-intro-innovacion'),LS('sc9b','📝','Propiedad intelectual y emprendimiento',['ino3']),R('sc9r','🚀','Práctica: el runway de una startup','real-runway'),B('sc9j','👹','Jefe final: Titán del Silicio','boss-innovacion')]}
    ,{id:'derecho',title:'Derecho, normas y organización',color:'#b8482f',dark:'#923520',world:'queretaro',boss:{name:'Coloso del Reglamento',title:'Jefe final · Querétaro'},place:'Querétaro, México · 1916–1917',hero:'Pastor Rouaix y el Congreso Constituyente',
     note:'En el Teatro de la República sesionó el Congreso Constituyente: el 5 de febrero de 1917 se promulgó la Constitución, con el artículo 123 sobre el trabajo.',
     nodes:[withIntro(L('sc10a','⚖️','Trabajo, contratos y datos','dr',2),'society-intro-derecho'),LS('sc10b','📏','Normas y calidad',['dr3']),LS('sc10c','🏢','Administración de organizaciones',['dr4']),R('sc10r','💵','Práctica: horas extras y aguinaldo','real-nomina'),B('sc10j','👹','Jefe final: Coloso del Reglamento','boss-derecho')]}
  ]
};
