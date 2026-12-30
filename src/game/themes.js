// Temas del modo aventura: uno por bioma (world). El paisaje reutiliza el dibujo isométrico del bioma (world/*.js);
// aquí solo se añade lo que es propio del juego: cielo, horizonte, enemigos, jefe y armas.
// Añadir un tema: una entrada por `world` (la misma clave que BIOMES). Colores en hex.
const beast=(name,body,dark,belly,ear=2)=>({kind:'beast',name,pal:{body,dark,belly,ear}});
const golem=(name,body,dark,light,glow='#ffb347')=>({kind:'golem',name,pal:{body,dark,light,glow}});
const bird=(name,body,dark,beak='#e8a020')=>({kind:'bird',name,pal:{body,dark,beak}});

export const THEMES={
  ishango:{
    sky:['#f2a65a','#ffe6b0'],sun:'#fff3c4',far:{kind:'mount',c:'#7d7c93',c2:'#9a93a2'},lake:'#4f9bd1',
    enemies:[beast('Hipopótamo gruñón','#7b7480','#5a5463','#a69fae'),golem('Golem de roca','#9a948a','#6e6a62','#b8b2a6'),bird('Buitre contador','#4a4038','#2e2620')],
    boss:{...beast('Rey Hipopótamo del Lago','#6a6275','#4a4358','#948ca0'),k:2.3,shot:'#9a948a',title:'Jefe final · Ishango'},
    weapons:{ranged:{name:'Lanza de pesca',c:'#e8dcc0',tip:'#d8e6f0'},melee:{name:'Hacha de piedra',c:'#6b4429',tip:'#9a948a'}},
    sights:['hut','tally','rack','hut'],treasure:'🦴'
  },
  uruk:{
    sky:['#e8a05e','#f8e2b0'],sun:'#fff0c0',far:{kind:'dunes',c:'#cfa970',c2:'#dcc08c',zig:true},
    enemies:[beast('Chacal del desierto','#b98a52','#7a5530','#e0c48e',4),golem('Golem de arcilla','#c47a4a','#8a4f2c','#dc9a68','#ffd23f'),bird('Buitre del templo','#5a4a3a','#33281e')],
    boss:{...golem('Coloso de Arcilla','#b4673c','#7a4326','#d68a58','#ffd23f'),k:2.2,shot:'#c47a4a',title:'Jefe final · Uruk'},
    weapons:{ranged:{name:'Honda',c:'#7a4a2a',tip:'#b8a890'},melee:{name:'Bastón de escriba',c:'#7a4a2a',tip:'#c47a4a'}},
    sights:['whitetemple','wall','stele','wall'],treasure:'📜'
  },
  woolsthorpe:{
    sky:['#8fc3ea','#e2f2f9'],sun:'#fffbd0',far:{kind:'hills',c:'#79a35a',c2:'#93b86c'},
    enemies:[beast('Oveja furiosa','#efece0','#8a8678','#ffffff',1),bird('Cuervo curioso','#2a2a33','#17171d'),golem('Golem de heno','#d9b84a','#9a8230','#ecd37a','#ff6b4a')],
    boss:{...golem('Gran Manzano Gravitatorio','#8a4a2a','#5a2f1a','#4a9a3f','#ff4b4b'),k:2.2,shot:'#d63b3b',title:'Jefe final · Woolsthorpe'},
    weapons:{ranged:{name:'Manzanas',c:'#d63b3b',tip:'#4a9a3f'},melee:{name:'Bastón de pastor',c:'#6b4429',tip:'#b5b0a2'}},
    sights:['church','manor'],treasure:'🍎'
  },
  paris:{
    sky:['#b79ad8','#f3d9e6'],sun:'#fff0d8',far:{kind:'roofs',c:'#7a6a8c',c2:'#9a88a8'},
    enemies:[beast('Perro callejero','#8a6a4a','#5a4430','#c8a880',3),bird('Paloma parisina','#a8a8b4','#6a6a78','#e8a020'),golem('Gárgola de piedra','#8a8a94','#5e5e68','#aeaeb8','#7fd1ff')],
    boss:{...golem('Gárgola Gigante','#76767f','#4a4a54','#9a9aa6','#ce82ff'),k:2.2,shot:'#ce82ff',title:'Jefe final · París'},
    weapons:{ranged:{name:'Tinta mágica',c:'#2f5fa8',tip:'#ce82ff'},melee:{name:'Pluma de acero',c:'#eee6cf',tip:'#2f5fa8'}},
    sights:['notredame','observatoire','pontneuf','louvre'],treasure:'∫'
  }  ,basilea:{
    sky:['#8fb8e0','#eaf3fa'],sun:'#fffbd0',far:{kind:'hills',c:'#6a8f5a',c2:'#86a870'},lake:'#4d92c9',
    enemies:[beast('Perro de Basilea','#8a6a4a','#5a4430','#c8a880',3),bird('Cuervo contable','#2a2a33','#17171d'),golem('Golem de arenisca','#b4584a','#8f3f35','#d98a7a','#ffd23f')],
    boss:{...golem('Coloso Exponencial','#b4584a','#8f3f35','#d98a7a','#ffd23f'),k:2.2,shot:'#e07a6a',title:'Jefe final · Basilea'},
    weapons:{ranged:{name:'Pluma de ganso',c:'#eee6cf',tip:'#44506a'},melee:{name:'Regla de bronce',c:'#b8860b',tip:'#f2c24b'}},sights:['munster','rathaus'],treasure:'e'},
  alejandria:{
    sky:['#f0b86a','#fbe9bd'],sun:'#fff3c4',far:{kind:'dunes',c:'#d8bd80',c2:'#e2cc98'},lake:'#3f93c7',
    enemies:[beast('Chacal del Nilo','#b98a52','#7a5530','#e0c48e',4),bird('Ibis escriba','#efe8d6','#9a9484'),golem('Golem de mármol','#d9d0ba','#a89f8a','#efe8d6','#7fd1ff')],
    boss:{...golem('Esfinge Axiomática','#d9c48a','#a8905a','#efe8d6','#3b6ea8'),k:2.3,shot:'#3b6ea8',title:'Jefe final · Alejandría'},
    weapons:{ranged:{name:'Estilete',c:'#8a6a3a',tip:'#d9d0ba'},melee:{name:'Compás de bronce',c:'#b8860b',tip:'#d9d0ba'}},sights:['faro','biblioteca'],treasure:'📜'},
  bagdad:{
    sky:['#e8a85e','#f8e2b0'],sun:'#fff0c0',far:{kind:'dunes',c:'#cfb87c',c2:'#dcc894'},lake:'#4a95b8',
    enemies:[beast('Camello travieso','#c4a060','#8a6a38','#e8d4a0',3),bird('Halcón mensajero','#6a5a4a','#3a2e22'),golem('Golem de adobe','#cdb07a','#9a7e4a','#e0c898','#3f86a8')],
    boss:{...golem('Genio de las Ecuaciones','#3f86a8','#2a5a74','#7fc4e0','#ffd23f'),k:2.3,shot:'#3f86a8',title:'Jefe final · Bagdad'},
    weapons:{ranged:{name:'Astrolabio lanzable',c:'#b8860b',tip:'#f2c24b'},melee:{name:'Cálamo de caña',c:'#7a5a34',tip:'#1f140e'}},sights:['sabiduria','mezquita'],treasure:'0'},
  gottingen:{
    sky:['#9bb8d8','#eef3f8'],sun:'#fffbd0',far:{kind:'hills',c:'#5f8a5a',c2:'#7aa070'},lake:'#4d80b0',
    enemies:[beast('Gato de biblioteca','#8a8a8a','#5a5a5a','#d0d0d0',2),bird('Cuervo teórico','#2a2a33','#17171d'),golem('Golem de pizarra','#4a5a6a','#2f3a46','#7a8a9a','#ffd23f')],
    boss:{...golem('Guardián del Infinito','#4a5a6a','#2f3a46','#7a8a9a','#ce82ff'),k:2.3,shot:'#ce82ff',title:'Jefe final · Gotinga'},
    weapons:{ranged:{name:'Tiza',c:'#f5f5f5',tip:'#cfd8e8'},melee:{name:'Borrador de pizarra',c:'#6a4a52',tip:'#d0c6ae'}},sights:['observatorio','aula'],treasure:'∞'},
  pascal:{
    sky:['#a9b4d8','#f3e6ef'],sun:'#fff0d8',far:{kind:'roofs',c:'#7a7a8c',c2:'#9a98a8'},lake:'#4f86b8',
    enemies:[beast('Gato de callejón','#6a6a6a','#444','#b8b8b8',2),bird('Paloma jugadora','#a8a8b4','#6a6a78','#e8a020'),golem('Golem de dados','#e8e8e8','#a8a8a8','#ffffff','#d63b3b')],
    boss:{...golem('Gran Dado Fatal','#f0f0f0','#b0b0b0','#ffffff','#d63b3b'),k:2.2,shot:'#d63b3b',title:'Jefe final · París de Pascal'},
    weapons:{ranged:{name:'Dados',c:'#f5f5f5',tip:'#d63b3b'},melee:{name:'Pluma de acero',c:'#eee6cf',tip:'#2f5fa8'}},sights:['portroyal','pontneuf'],treasure:'🎲'},
  instituto:{
    sky:['#9fa8d8','#e8eaf6'],sun:'#fffbd0',far:{kind:'roofs',c:'#6a7090',c2:'#8a90a8'},lake:'#4d80b0',
    enemies:[beast('Perro del Sena','#7a6a5a','#4a4036','#b8a890',3),bird('Paloma académica','#a8a8b4','#6a6a78','#e8a020'),golem('Gárgola de estudio','#8a8a94','#5e5e68','#aeaeb8','#7fd1ff')],
    boss:{...golem('Coloso del Gradiente','#5a7a8a','#3a5260','#8ab0c0','#7fd1ff'),k:2.3,shot:'#7fd1ff',title:'Jefe final · Instituto de Francia'},
    weapons:{ranged:{name:'Tinta azul',c:'#2f5fa8',tip:'#7fd1ff'},melee:{name:'Pluma de acero',c:'#eee6cf',tip:'#2f5fa8'}},sights:['instituto','notredame'],treasure:'∇'}
  ,coalbrookdale:{
    sky:['#9aa8b8','#e6e9ec'],sun:'#fff3c4',far:{kind:'hills',c:'#5f8a5a',c2:'#7aa070'},lake:'#5a8fa8',
    enemies:[beast('Perro de la fundición','#6a5a4a','#44382c','#b8a890',3),bird('Cuervo de humo','#2a2a33','#17171d'),golem('Golem de escoria','#4a4f58','#2f333a','#8a909a','#ff9a2e')],
    boss:{...golem('Titán de Hierro Fundido','#4a4f58','#2f333a','#8a909a','#ff9a2e'),k:2.3,shot:'#ff9a2e',title:'Jefe final · Coalbrookdale'},
    weapons:{ranged:{name:'Lingote lanzable',c:'#4a4f58',tip:'#ff9a2e'},melee:{name:'Martillo de forja',c:'#6b4429',tip:'#4a4f58'}},sights:['ironbridge','horno'],treasure:'⚙'},
  kennedy:{
    sky:['#8fc3ea','#eef6fb'],sun:'#fffbd0',far:{kind:'hills',c:'#7aa070',c2:'#92b585'},lake:'#3f93c7',
    enemies:[beast('Cangrejo de la costa','#c4703a','#8a4a22','#e8b080',2),bird('Pelícano de control','#e8e8e8','#9a9a9a'),golem('Golem de plataforma','#9aa0a8','#6e7580','#c9ccd1','#d9733a')],
    boss:{...golem('Guardián de la Cuenta Atrás','#c9ccd1','#6e7580','#f2f2f2','#d9733a'),k:2.3,shot:'#d9733a',title:'Jefe final · Centro Espacial Kennedy'},
    weapons:{ranged:{name:'Informe técnico',c:'#f2f2f2',tip:'#d9733a'},melee:{name:'Linterna de inspección',c:'#6e7580',tip:'#f2c24b'}},sights:['vab','plataforma'],treasure:'O'},
  soho:{
    sky:['#a9b4c8','#efe9dc'],sun:'#fff0d8',far:{kind:'roofs',c:'#7a7a8c',c2:'#9a98a8'},lake:'#4f86a8',
    enemies:[beast('Caballo de tiro','#8a6a4a','#5a4430','#c8a880',3),bird('Gorrión de la fábrica','#7a6a5a','#4a3e32'),golem('Golem de engranajes','#a2563f','#7d3f2f','#d98a7a','#f2c24b')],
    boss:{...golem('Coloso de la Demanda','#a2563f','#7d3f2f','#d98a7a','#f2c24b'),k:2.3,shot:'#f2c24b',title:'Jefe final · Soho'},
    weapons:{ranged:{name:'Moneda de Soho',c:'#b8860b',tip:'#f2c24b'},melee:{name:'Llave inglesa',c:'#4a4f58',tip:'#b8b0a0'}},sights:['sohomanufactory','maquina'],treasure:'£'},
  brettonwoods:{
    sky:['#8fb8e0','#eaf3fa'],sun:'#fffbd0',far:{kind:'mount',c:'#6a7f8f',c2:'#8a9fae'},lake:'#4a86b0',
    enemies:[beast('Alce del bosque','#7a5a3a','#4a3622','#b89870',3),bird('Halcón diplomático','#6a5a4a','#3a2e22'),golem('Golem de lingotes','#c9a53a','#8a6e1c','#f2d070','#7fd1ff')],
    boss:{...golem('Titán del Patrón Oro','#c9a53a','#8a6e1c','#f2d070','#7fd1ff'),k:2.3,shot:'#f2d070',title:'Jefe final · Bretton Woods'},
    weapons:{ranged:{name:'Moneda de oro',c:'#f2c24b',tip:'#fff0a0'},melee:{name:'Pluma de tratado',c:'#eee6cf',tip:'#2f5fa8'}},sights:['hotel','saladeoro'],treasure:'$'},
  pisa:{
    sky:['#f0c27a','#fbeccd'],sun:'#fff3c4',far:{kind:'hills',c:'#8aa070',c2:'#a3b68a'},lake:'#5a96b8',
    enemies:[beast('Gato de la plaza','#8a8a8a','#5a5a5a','#d0d0d0',2),bird('Paloma de mármol','#e8e8e8','#a0a0a0'),golem('Golem de mármol','#f1ede2','#b8b2a0','#ffffff','#2e9a6a')],
    boss:{...golem('Hidra del Interés Compuesto','#d8d2c0','#a8a290','#f1ede2','#2e9a6a'),k:2.3,shot:'#2e9a6a',title:'Jefe final · Pisa'},
    weapons:{ranged:{name:'Ábaco volador',c:'#8a6a3a',tip:'#f1ede2'},melee:{name:'Pluma de Leonardo',c:'#eee6cf',tip:'#2f5fa8'}},sights:['torrepisa','duomo'],treasure:'1'},
  venecia:{
    sky:['#f0b890','#fde9d8'],sun:'#fff3c4',far:{kind:'roofs',c:'#a8806a',c2:'#c09a84'},lake:'#3f8fb0',
    enemies:[beast('Rata de góndola','#6a5a50','#443830','#b8a898',2),bird('Gaviota mercader','#f0f0f0','#a0a0a0','#e8a020'),golem('Golem de libro mayor','#7a3a30','#4f221c','#c08a7a','#f2c24b')],
    boss:{...golem('Gran Libro Mayor','#7a3a30','#4f221c','#c08a7a','#f2c24b'),k:2.3,shot:'#f2c24b',title:'Jefe final · Venecia'},
    weapons:{ranged:{name:'Tintero lanzable',c:'#22252b',tip:'#2f5fa8'},melee:{name:'Pluma de contador',c:'#eee6cf',tip:'#22252b'}},sights:['sanmarcos','arsenal'],treasure:'='},
  highland:{
    sky:['#a8b4c0','#ecebe6'],sun:'#fff0d8',far:{kind:'roofs',c:'#7a7a84',c2:'#9a9aa4'},lake:'#6a8fa8',
    enemies:[beast('Perro de la fábrica','#6a6a6a','#444','#b8b8b8',3),bird('Gorrión de la línea','#8a7a6a','#4a3e32'),golem('Golem de chasis','#6e7580','#454b54','#a8aeb8','#ff9a2e')],
    boss:{...golem('Autómata de la Línea','#6e7580','#454b54','#a8aeb8','#ff9a2e'),k:2.3,shot:'#ff9a2e',title:'Jefe final · Highland Park'},
    weapons:{ranged:{name:'Tuerca lanzable',c:'#6e7580',tip:'#b8b8b8'},melee:{name:'Llave de tuercas',c:'#4a4f58',tip:'#b8b0a0'}},sights:['fabrica','linea'],treasure:'T'},
  londres:{
    sky:['#aab0a0','#e8e6d8'],sun:'#fff0d8',far:{kind:'roofs',c:'#7a7a74',c2:'#9a9a92'},lake:'#7a8a6a',
    enemies:[beast('Rata del colector','#5a4a40','#3a2e28','#a89888',2),bird('Cuervo del Támesis','#2a2a33','#17171d'),golem('Golem de ladrillo','#a8845a','#7d5f40','#d0b088','#7fd1ff')],
    boss:{...golem('Leviatán del Támesis','#5a7a5a','#3a5a3a','#8aaa8a','#7fd1ff'),k:2.3,shot:'#7fd1ff',title:'Jefe final · Londres'},
    weapons:{ranged:{name:'Cubo de cal',c:'#d8d8d0',tip:'#7fd1ff'},melee:{name:'Pala de ingeniero',c:'#6b4429',tip:'#6e7580'}},sights:['crossness','embankment'],treasure:'♻'},
  paloalto:{
    sky:['#8fc3ea','#fdf1d0'],sun:'#fffbd0',far:{kind:'hills',c:'#b8a46a',c2:'#cdb87e'},lake:'#4a90b8',
    enemies:[beast('Coyote de las colinas','#a08a5a','#6a5a38','#d8c898',3),bird('Colibrí de silicio','#3f8a6a','#24503e'),golem('Golem de oblea','#8a96a8','#5a6678','#bcc6d4','#7fd1ff')],
    boss:{...golem('Titán del Silicio','#8a96a8','#5a6678','#bcc6d4','#7fd1ff'),k:2.3,shot:'#7fd1ff',title:'Jefe final · Palo Alto'},
    weapons:{ranged:{name:'Chip lanzable',c:'#22252b',tip:'#7fd1ff'},melee:{name:'Pinzas de laboratorio',c:'#b8b0a0',tip:'#6e7580'}},sights:['garage','fairchild'],treasure:'Si'}
  ,queretaro:{
    sky:['#f0b890','#fde9d8'],sun:'#fff3c4',far:{kind:'hills',c:'#a8806a',c2:'#c09a84'},lake:'#5a96a8',
    enemies:[beast('Lagartija de cantera','#8aa070','#5a7a48','#c8d8a8',2),bird('Paloma del teatro','#e8e8e8','#a0a0a0'),golem('Golem de expediente','#d9a08a','#b87e6a','#f1e9d8','#f2c24b')],
    boss:{...golem('Coloso del Reglamento','#b87e6a','#8a5a48','#f1e9d8','#f2c24b'),k:2.3,shot:'#f2c24b',title:'Jefe final · Querétaro'},
    weapons:{ranged:{name:'Sello oficial',c:'#a8503a',tip:'#f2c24b'},melee:{name:'Mazo de juez',c:'#6b4429',tip:'#b8b0a0'}},sights:['teatro','acueducto'],treasure:'§'}
};
export const themeOf=w=>THEMES[w]||THEMES.ishango;
