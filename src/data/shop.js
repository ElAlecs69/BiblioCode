// Catálogo de skins (estilo Fortnite: rareza, tienda rotativa) y recompensas del pase de batalla.
export const RAR=[{n:'Común',c:'#9fb0b8'},{n:'Poco común',c:'#58cc02'},{n:'Raro',c:'#1cb0f6'},{n:'Épico',c:'#ce82ff'},{n:'Legendario',c:'#ff9600'}];
export const PRICE=[200,400,800,1300,2000];
export const TYPE={outfit:'Atuendo',acc:'Accesorio',aura:'Aura'};
const I=(id,name,r,t,set,pass)=>({id,name,r,t,set,pass:!!pass,price:PRICE[r]});
// acc: 1 corona, 2 gorra, 3 casco, 4 orejas de gato, 5 halo, 6 banda ninja
export const CAT=[
  I('newton','Newton Aprendiz',0,'outfit',{shirt:'#8a4a26',hair:'#d6d6d6',style:2,glass:0,acc:0,bg:'#6b4222'}),
  I('leibniz','Leibniz de París',1,'outfit',{shirt:'#2b70c9',hair:'#d6d6d6',style:2,glass:2,acc:0,bg:'#a559d9'}),
  I('ninja','Ninja de Límites',2,'outfit',{shirt:'#12100e',hair:'#12100e',style:1,glass:1,acc:6,bg:'#1899d6'}),
  I('euler','Euler Cósmico',2,'outfit',{shirt:'#1cb0f6',hair:'#3a2a20',style:1,glass:2,acc:0,bg:'#131f5a',aura:'#1cb0f6'}),
  I('lagrange','Reina Lagrange',3,'outfit',{shirt:'#ff4b4b',hair:'#b5651d',style:2,glass:0,acc:1,bg:'#8a1f1a',aura:'#ffc800'}),
  I('riemann','Riemann Fantasma',3,'outfit',{shirt:'#e5e5e5',hair:'#d6d6d6',style:0,glass:1,acc:5,bg:'#26263a',aura:'#9fb0b8'}),
  I('noether','Noether Legendaria',4,'outfit',{shirt:'#ce82ff',hair:'#e8c872',style:0,glass:2,acc:1,bg:'#2b0b45',aura:'#ff9ae8'}),
  I('gorra','Gorra Roja',1,'acc',{acc:2}),I('gato','Orejas de gato',1,'acc',{acc:4}),I('casco','Casco de obra',2,'acc',{acc:3}),
  I('halo','Halo',3,'acc',{acc:5}),I('corona','Corona',3,'acc',{acc:1}),
  I('a_brisa','Aura Brisa',1,'aura',{aura:'#58cc02'}),I('a_llama','Aura Llamarada',2,'aura',{aura:'#ff9600'}),
  I('a_plasma','Aura Plasma',3,'aura',{aura:'#ce82ff'}),I('a_nova','Aura Supernova',4,'aura',{aura:'#ffc800'}),
  // Exclusivas del pase de batalla (no se venden)
  I('p_halo','Halo de Temporada',3,'acc',{acc:5,aura:'#ffe27a'},1),I('p_cosmo','Cosmonauta',3,'outfit',{shirt:'#e5e5e5',hair:'#3a2a20',style:1,glass:1,acc:3,bg:'#0b1d3a',aura:'#1cb0f6'},1),
  I('p_ember','Aura Brasa',3,'aura',{aura:'#ff4b4b'},1),I('p_prism','Prisma',4,'outfit',{shirt:'#6bfffa',hair:'#ce82ff',style:0,glass:2,acc:6,bg:'#05071a',aura:'#6bfffa'},1),
  I('p_orejas','Orejas Estelares',4,'acc',{acc:4,aura:'#ff9ae8'},1),I('p_omega','Omega Infinito',4,'outfit',{shirt:'#ffc800',hair:'#12100e',style:2,glass:1,acc:1,bg:'#12051f',aura:'#ff9600'},1)
];
export const SELL=CAT.filter(i=>!i.pass);
export const item=id=>CAT.find(i=>i.id===id);
// Pase de batalla: 30 niveles por temporada (mes); 1 nivel = XPL de EXP ganada en la temporada.
export const LV=30,XPL=100,PASS_PRICE=500,PROT_PRICE=200,MULT_PRICE=150,HP_PRICE=350,MULT_MIN=15;
const PS={5:'p_halo',10:'p_cosmo',15:'p_ember',20:'p_prism',25:'p_orejas',30:'p_omega'};
export const reward=(n,prem)=>prem
  ?(PS[n]?{t:'skin',id:PS[n]}:n%5===0?{t:'mult'}:n%7===0?{t:'prot'}:{t:'gem',n:n%2?25:40})
  :(n%10===0?{t:'prot'}:n%4===0?{t:'hp'}:{t:'gem',n:10+Math.floor(n/5)*5});
