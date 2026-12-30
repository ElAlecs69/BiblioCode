// Curiosidades de los edificios del paisaje del camino (mundo isométrico); se abren con un clic en el edificio.
// Misma forma que los personajes del mundo isométrico: { n: nombre, c: color del título, t: [páginas de texto] }.
// Añadir un edificio: en world/<bioma>.js ponlo en `landmarks` con `bld:1`, `mk` (altura del «!») y `fact` (clave de aquí; por defecto su `kind`).
export const FACTS={
  // —— Ishango (Edad de Piedra) ——
  hut:{n:'Cabañas de Ishango',c:'#ffb347',t:[
    'Aquí vivían pescadores y recolectores junto al lago Eduardo, hace unos 20 000 años. No había ciudades ni escritura.',
    'Las cabañas están dibujadas como una hipótesis: lo que se conserva son herramientas de piedra y huesos, no casas.',
    'Se cree que una erupción volcánica terminó enterrando el asentamiento, y por eso sobrevivieron tantos restos.']},
  tally:{n:'El hueso de Ishango',c:'#e8dcc0',t:[
    'Es el peroné de un babuino, de unos 10 cm, con muescas grabadas en tres columnas. Lo halló Jean de Heinzelin en 1950.',
    'Las muescas de dos columnas suman 60 y las de la tercera suman 48. ¿Casualidad o cuenta hecha a propósito?',
    'Unos creen que es un calendario lunar; otros, una herramienta para contar. Nadie lo sabe con seguridad.']},
  rack:{n:'Secadero de pescado',c:'#9fd3e8',t:[
    'El lago Eduardo es rico en peces, y en la zona se han hallado puntas de hueso para pescar.',
    'Secar el pescado permite guardarlo para días malos. Y si hay que repartirlo entre todos… ¡eso ya es dividir!']},
  // —— Uruk (~3300 a. C.) ——
  whitetemple:{n:'El Templo Blanco de Uruk',c:'#f3ead2',t:[
    'Estaba dedicado a Anu, dios del cielo, y se alzaba sobre una gran plataforma de más de 10 metros.',
    'Sus muros estaban cubiertos de yeso blanco que brillaba bajo el sol, y por eso lo llamamos «blanco».',
    'Uruk fue una de las primeras ciudades del mundo y llegó a tener decenas de miles de habitantes.']},
  wall:{n:'La muralla de Uruk',c:'#e0b878',t:[
    'La tradición atribuye la muralla al rey Gilgamesh, un gobernante legendario que protagoniza el poema más antiguo conocido.',
    'Los arqueólogos la datan unos siglos después de esta época y le calculan alrededor de 9 km de largo.',
    'Rodeaba la ciudad con cientos de torres. Defender tanta gente exigía contar soldados, grano y turnos de guardia.']},
  stele:{n:'Estela de la caza del león',c:'#cdb08a',t:[
    'Una estela de Uruk muestra a un gobernante cazando leones con arco y lanza. Tiene unos 5000 años.',
    'En esta época aparecen en Uruk las primeras tablillas de arcilla con signos de contabilidad: cebada, cerveza, ovejas…',
    'Contar con marcas en arcilla fue el primer paso hacia la escritura.']},
  // —— Woolsthorpe y Cambridge (1665–1667) ——
  manor:{n:'Woolsthorpe Manor',c:'#ffd23f',t:[
    'Isaac Newton nació aquí el 25 de diciembre de 1642, tres meses después de la muerte de su padre.',
    'En 1665 la peste cerró la Universidad de Cambridge y volvió a esta casa. Allí trabajó en las fluxiones, la óptica y la gravedad.',
    'La manzana: Newton contó de mayor que ver caer una le hizo pensar en la gravedad. La versión de que le cayó en la cabeza es un añadido posterior.']},
  church:{n:'Iglesia de Colsterworth',c:'#cfc7b0',t:[
    'Colsterworth es el pueblo vecino de Woolsthorpe. Newton fue bautizado en su iglesia.',
    'Nació tan pequeño y débil que, según contó su madre, cabría en una jarra. Aun así vivió 84 años.']},
  trinity:{n:'Trinity College, Cambridge',c:'#a9c4f0',t:[
    'Enrique VIII fundó Trinity College en 1546. Newton entró en 1661 como estudiante que pagaba sus estudios trabajando.',
    'En 1665 cerró por la peste y volvió a casa; regresó en 1667. En 1669, con 26 años, ya era profesor lucasiano.']},
  // —— París (1675) ——
  notredame:{n:'Catedral de Notre-Dame',c:'#d8cdb4',t:[
    'Su construcción empezó en 1163 y se alargó casi dos siglos. Cuando Leibniz vivía en París ya tenía más de 500 años.',
    'En 2019 sufrió un gran incendio y reabrió sus puertas en diciembre de 2024.']},
  observatoire:{n:'Observatorio de París',c:'#9fd3e8',t:[
    'Se fundó en 1667 bajo Luis XIV. Su primer director fue el astrónomo italiano Giovanni Domenico Cassini.',
    'En 1676, Ole Rømer, que trabajaba allí, comprobó con las lunas de Júpiter que la luz tarda tiempo en viajar: no es instantánea.']},
  pontneuf:{n:'El Pont Neuf',c:'#c9bfa6',t:[
    'Se terminó en 1607 y su nombre significa «Puente Nuevo». Hoy es el puente en pie más antiguo de París sobre el Sena.',
    'Fue el primero de la ciudad sin casas encima: desde él se veía el río. Cruzarlo era el paseo de moda.']},
  louvre:{n:'El Louvre',c:'#ffd23f',t:[
    'En 1675 era un palacio real; no fue museo hasta 1793. Luis XIV se mudó a Versalles en 1682.',
    'Leibniz llegó a París en 1672 como diplomático, con un plan para que Luis XIV conquistara Egipto. No funcionó, pero él se quedó.',
    'Aquí estudió matemáticas con Christiaan Huygens. El 29 de octubre de 1675 escribió por primera vez el signo ∫, una «S» larga de summa.']}
};
import {FACTS_EXT} from './facts-ext.js';
Object.assign(FACTS,FACTS_EXT);
import {FACTS_SOCIETY} from './facts-society.js';
Object.assign(FACTS,FACTS_SOCIETY);
