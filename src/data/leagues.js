// 17 ligas (de menor a mayor). min = ⚡ XP total para entrar. pal: a=claro, b=medio, c=borde, d=placa, e=acento.
const L=(name,min,emblem,a,b,c,d,e)=>({name,min,emblem,pal:{a,b,c,d,e}});
export const LEAGUES=[
  L('Papel',0,'sheet','#f4efe0','#d9d2bd','#a89f86','#7d7660','#ffffff'),
  L('Plástico',100,'brick','#6ec6ff','#2e9be6','#1b6fb0','#124a78','#ffd23f'),
  L('Madera',250,'planks','#c58b52','#9a6234','#6b4222','#4a2d17','#e2b27a'),
  L('Cuero',500,'stitch','#b5683a','#8a4a26','#5e3016','#3e1f0e','#e8b07a'),
  L('Cristal',800,'gemhex','#d9b8ff','#9b5de5','#6a2fb0','#3f1a75','#f2e6ff'),
  L('Cobre',1200,'coin','#f0a070','#c8683a','#8a3f1f','#5a2512','#ffd0a8'),
  L('Bronce',1700,'sword','#e0a55a','#b87333','#7a4a1f','#4e2f12','#f7d09a'),
  L('Hierro',2300,'swords','#c9ced6','#8a929e','#555c66','#30353c','#e8ecf2'),
  L('Plata',3000,'swords','#f2f5fa','#b9c3d0','#7d8896','#4a5360','#ffffff'),
  L('Oro',3800,'star','#ffe27a','#f2b630','#a8740f','#6b4708','#fff3b8'),
  L('Diamante',4800,'gemdia','#d8f6ff','#6fd3f5','#2c8fb8','#175677','#ffffff'),
  L('Esmeralda',6000,'gememe','#8cf0b0','#2fc470','#168045','#0c4a28','#d8ffe8'),
  L('Maestros',7500,'helm','#c9c9d4','#7f7f94','#454558','#26263a','#ff7a3a'),
  L('Campeones',9500,'skull','#ff7a5a','#d63b2f','#8a1f1a','#4a0f0c','#ffd23f'),
  L('Titanes',12000,'crown','#ffd04a','#e09a1a','#8a5a08','#3a2504','#fff7c8'),
  L('Leyenda',15000,'sun','#ff9ae8','#c04bd8','#6a1f8a','#2b0b45','#ffd23f'),
  L('Antimateria',20000,'atom','#6bfffa','#1fb7d6','#0b3b6e','#05071a','#7cff6b')
];
