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
  }
};
export const themeOf=w=>THEMES[w]||THEMES.ishango;
