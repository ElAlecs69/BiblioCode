// Biomas de la Unidad 3 (El ingeniero y su entorno socioeconómico). Misma fábrica que ext-biomes.js: cada bioma declara paleta,
// edificios (bld:1 con curiosidades en game/facts-society.js), personajes (talk) y un secreto escondido (kind:'egg').
// Los personajes hablan en tercera persona y solo con datos verificables; no se inventan citas ni diálogos. Fuentes en docs/curriculo-unidad-3.md.
import {rnd,box,palette} from './iso.js';
import {person} from './char.js';
const house=(g,x,y,m,w,r,a=8,h=9)=>{box(g,x,y,a,h,w,m);box(g,x,y-h,a+1,2,r,m);box(g,x,y-h-2,a-2,2,r,m);box(g,x,y-h-4,a-5,2,r,m)};
const tower=(g,x,y,m,w,c,a=4,h=24)=>{box(g,x,y,a,h,w,m);box(g,x,y-h,a-1,2,c,m);box(g,x,y-h-2,a-2,3,c,m)};
const cols=(g,x,y,m,c,n=3,h=14)=>{for(let i=0;i<n;i++)box(g,x+i*6-n*3,y,2,h,c,m);box(g,x,y-h,n*3+2,2,c,m)};
const tree=(g,x,y,m,tr,lf,h=7,r=6)=>{box(g,x,y,2,h,tr,m);box(g,x,y-h,r,r+2,lf,m)};
const dome=(g,x,y,m,w,c,a=8,h=8)=>{box(g,x,y,a,h,w,m);box(g,x,y-h,a-1,3,c,m);box(g,x,y-h-3,a-3,3,c,m);box(g,x,y-h-6,1,3,c,m)};
const glow=(g,x,y,t,c)=>{g.fillStyle=c;if(Math.sin(t*3)>-.3)g.fillRect(x-1,y-28,2,3)};
const pal=o=>palette({trunk:'#6b4429',leaf:'#4f8f45',beam:'#5a3d2a',stone:'#b8b0a0',hair:'#3a2a20',skin:'#e4b18b',coat:'#44506a',coat2:'#6a3f3f',tun:'#e9e1cf',gold:'#f2c24b',...o});
const base=P=>({tree:(g,x,y,m)=>tree(g,x,y,m,P.trunk,P.leaf),lamp:(g,x,y,m)=>{box(g,x,y,2,8,P.beam,m);g.fillStyle='#f2c24b';g.fillRect(x-1,y-11,3,3)},
  egg:(g,x,y,m,t)=>{box(g,x,y,3,4,P.stone,m);glow(g,x,y+14,t,'#ffd23f')}});
function make(o){
  const fxs=o.sym,fc=o.symColor;
  return {ground:o.ground,field:o.field,amb:o.amb,laneP:o.laneP,lanes:o.lanes||[],region:o.region,scatter:o.scatter,landmarks:o.landmarks,
    draw:(g,k,x,y,m,t)=>o.kinds[k]?.(g,x,y,m,t),
    fx(g,W,H,t,wt){g.font='10px monospace';g.textAlign='center';
      for(let i=0;i<fxs.length;i++){const p=(t*.06+i/fxs.length)%1,yy=H-p*H,a=wt(yy)*Math.sin(p*Math.PI)*.8;if(a<.05)continue;
        g.fillStyle=`rgba(${fc},${a})`;g.fillText(fxs[i],rnd(i+3)*W*.9+W*.05+Math.sin(t+i)*5,yy)}}};
}
const water=(a,b,edge,s0=.64,k=.05)=>(gx,gy,fx,d)=>{const s=s0+k*Math.sin(d*.08);return fx>s?{pal:[a,b],anim:1}:fx>s-.05?{pal:[edge,edge]}:null};

// Coalbrookdale (Shropshire, Reino Unido), 1779: río Severn, hornos de hierro, Puente de Hierro.
const C1=pal({g1:'#6f9a4f',g2:'#648f46',f1:'#9bb06a',f2:'#8fa55e',w1:'#5a8fa8',w2:'#4f839c',iron:'#4a4f58',iron2:'#2f333a',brick:'#a2563f',brick2:'#7d3f2f',roof:'#5a4a44',smoke:'#cfcfcf'});
export const coalbrookdale=make({ground:[C1.g1,C1.g2],field:[C1.f1,C1.f2],amb:[1,.98,.94],laneP:.08,sym:['Fe','⚙','kN','1779','C','N'],symColor:'60,60,70',
  region:water(C1.w1,C1.w2,C1.stone),scatter:r=>r<.07?'tree':r<.1?'chimenea':r<.13?'lamp':null,
  landmarks:[{at:.18,side:-1,kind:'ironbridge',bld:1,mk:30},{at:.45,side:-1,kind:'horno',bld:1,mk:36},{at:.72,side:-1,kind:'casadarby',bld:1,mk:22},
    {at:.33,side:1,kind:'telford',dk:-2,talk:{n:'Thomas Telford',c:'#ffd23f',t:['Telford (1757–1834) fue un ingeniero escocés, hijo de un pastor. Desde 1787 inspeccionó las obras públicas del condado de Shropshire, donde está este puente.','Fue el primer presidente de la Institution of Civil Engineers, desde 1820, y construyó caminos, canales y puentes, como el acueducto de Pontcysyllte (1805) y el puente colgante de Menai (1826).','Cerca de aquí levantó el puente de hierro de Buildwas, en 1796.']}},
    {at:.6,side:1,kind:'darby',dk:-2,talk:{n:'Abraham Darby I',c:'#8fd3ff',t:['Darby (1678–1717) fundió hierro en Coalbrookdale con coque en lugar de carbón vegetal, hacia 1709. El hierro salió más barato.','Su nieto, Abraham Darby III, dirigió la construcción del Puente de Hierro sobre el Severn. Se terminó en 1779 y se abrió al tráfico en 1781.']}},
    {at:.9,side:1,kind:'egg',talk:{n:'Pieza de hierro misteriosa',c:'#ffd23f',t:['Una pieza de hierro fundido con una unión de espiga y caja, como las de carpintería. Era lo que los constructores sabían hacer, y lo aplicaron al nuevo material.','El puente es considerado el primer gran puente de hierro fundido del mundo. Misterio: ¿por qué ya no se construyen así? Porque el acero y el hierro forjado resultaron más resistentes a la tracción.']}}],
  kinds:{...base(C1),
    ironbridge:(g,x,y,m)=>{x=Math.round(x);y=Math.round(y);g.fillStyle='#b8b0a0';g.fillRect(x-17,y-8,4,12);g.fillRect(x+13,y-8,4,12);g.fillStyle='#2f333a';g.fillRect(x-16,y-9,32,2);g.fillStyle='#4a4f58';for(let i=-14;i<=14;i+=2){const h=Math.round(13*Math.sqrt(1-(i/15)**2));g.fillRect(x+i,y-7-h,2,2);if(i%4===0&&h>3)g.fillRect(x+i,y-9-h+2,1,h-2)}g.fillStyle='#6a707a';for(let i=-14;i<=14;i+=4)g.fillRect(x+i,y-10,1,2)},
    horno:(g,x,t0,m,t)=>{const y=t0;box(g,x,y,7,14,C1.brick,m);box(g,x,y-14,6,3,C1.brick2,m);box(g,x,y-17,4,12,C1.brick2,m);g.fillStyle=Math.sin(t*5)>0?'#ff9a2e':'#ffcf5a';g.fillRect(x-1,y-6,3,3)},
    casadarby:(g,x,y,m)=>house(g,x,y,m,C1.brick,C1.roof,9,10),
    chimenea:(g,x,y,m)=>{box(g,x,y,2,12,C1.brick2,m);g.fillStyle='#cfcfcf';g.fillRect(x-2,y-16,4,3)},
    telford:(g,x,y,m,t)=>person(g,x,y,t,C1.hair,C1.coat,m),darby:(g,x,y,m,t)=>person(g,x,y,t+1,C1.hair,C1.coat2,m)}});

// Centro Espacial Kennedy (Florida), 1986: edificio de ensamblaje, plataforma 39B, centro de control.
const K=pal({g1:'#8fb36a',g2:'#85a85f',f1:'#d8cba0',f2:'#cdbf92',w1:'#3f93c7',w2:'#3787bb',white:'#f2f2f2',grey:'#c9ccd1',grey2:'#9aa0a8',orange:'#d9733a',steel:'#6e7580'});
export const kennedy=make({ground:[K.g1,K.g2],field:[K.f1,K.f2],amb:[1,.99,.97],laneP:.05,sym:['O','℃','⚠','1986','Go','T-0'],symColor:'40,50,70',
  region:water(K.w1,K.w2,K.f1,.68,.04),scatter:r=>r<.05?'tree':r<.09?'lamp':null,
  landmarks:[{at:.15,side:-1,kind:'vab',bld:1,mk:60},{at:.45,side:-1,kind:'plataforma',bld:1,mk:48},{at:.72,side:-1,kind:'centrocontrol',bld:1,mk:22},
    {at:.3,side:1,kind:'boisjoly',dk:-2,talk:{n:'Roger Boisjoly',c:'#ffd23f',t:['Fue ingeniero en Morton Thiokol, fabricante de los cohetes de combustible sólido del transbordador.','En julio de 1985 escribió un memorando para advertir de los riesgos de las juntas tóricas. La noche anterior al lanzamiento argumentó contra despegar con tanto frío.','Declaró ante la Comisión Rogers y en 1988 recibió un premio de la AAAS por su defensa de la responsabilidad científica.']}},
    {at:.58,side:1,kind:'feynman',dk:-2,talk:{n:'Richard Feynman',c:'#8fd3ff',t:['Físico y premio Nobel (1965), fue miembro de la Comisión Rogers.','En una audiencia, el 11 de febrero de 1986, mostró ante las cámaras que una muestra del material del sello perdía flexibilidad en agua helada.','Su informe final insistió en que la realidad técnica debe pesar más que las relaciones públicas.']}},
    {at:.88,side:1,kind:'egg',talk:{n:'Anillo de goma',c:'#ffd23f',t:['Una junta tórica es un anillo de goma que cuesta muy poco. Su falla en el frío fue la causa técnica directa de la pérdida de una nave de más de mil millones de dólares.','Moraleja: en un sistema complejo, el componente más pequeño puede ser crítico. Por eso las advertencias de quienes lo conocen merecen atención.']}}],
  kinds:{...base(K),
    vab:(g,x,y,m)=>{box(g,x,y,14,30,K.white,m);box(g,x,y-30,14,2,K.grey2,m);g.fillStyle='#1c3f7a';g.fillRect(x-6,y-24,5,5);g.fillStyle='#c0392b';g.fillRect(x-3,y-23,3,2)},
    plataforma:(g,x,y,m)=>{box(g,x,y,8,3,K.grey,m);box(g,x+8,y,2,38,K.steel,m);box(g,x+8,y-38,3,2,K.steel,m);box(g,x,y-3,3,24,K.white,m);box(g,x,y-27,2,4,K.orange,m)},
    centrocontrol:(g,x,y,m)=>{box(g,x,y,11,9,K.grey,m);box(g,x,y-9,12,2,K.steel,m);g.fillStyle='#2a3a55';[-6,-1,4].forEach(d=>g.fillRect(x+d,y-7,3,3))},
    boisjoly:(g,x,y,m,t)=>person(g,x,y,t,K.hair,K.coat,m),feynman:(g,x,y,m,t)=>person(g,x,y,t+1,K.hair,K.coat2,m)}});

// Soho, Birmingham, 1776: fábrica Soho, casa de Boulton, máquina de vapor, canal.
const S=pal({g1:'#7aa05a',g2:'#6f9553',f1:'#a8b072',f2:'#9ea568',w1:'#4f86a8',w2:'#467b9c',brick:'#a2563f',brick2:'#7d3f2f',roof:'#4a4a55',cream:'#e8dfc4',iron:'#4a4f58'});
export const soho=make({ground:[S.g1,S.g2],field:[S.f1,S.f2],amb:[1,.96,.9],laneP:.08,sym:['£','⚙','P','Q','1776','HP'],symColor:'70,50,30',
  region:water(S.w1,S.w2,S.stone,.66,.04),scatter:r=>r<.06?'tree':r<.1?'lamp':r<.13?'barril':null,
  landmarks:[{at:.16,side:-1,kind:'sohomanufactory',bld:1,mk:34},{at:.42,side:-1,kind:'sohohouse',bld:1,mk:26},{at:.7,side:-1,kind:'maquina',bld:1,mk:36},
    {at:.3,side:1,kind:'boulton',dk:-2,talk:{n:'Matthew Boulton',c:'#ffd23f',t:['Boulton (1728–1809) fue un empresario de Birmingham. Su fábrica de Soho, abierta en 1766, producía objetos metálicos y empleaba a cientos de personas.','En 1775 se asoció con James Watt: Boulton aportó capital y red comercial; Watt, el diseño.','Fue miembro de la Sociedad Lunar, un grupo de industriales y científicos que se reunía cerca de la luna llena.']}},
    {at:.58,side:1,kind:'watt',dk:-2,talk:{n:'James Watt',c:'#8fd3ff',t:['Watt (1736–1819) nació en Escocia. En 1765 concibió el condensador separado, que evitaba calentar y enfriar el cilindro en cada ciclo, y lo patentó en 1769.','Se le atribuye la unidad «caballo de fuerza» para explicar a los clientes cuánto trabajo hacían sus máquinas. La unidad de potencia del SI se llama watt en su honor.']}},
    {at:.88,side:1,kind:'egg',talk:{n:'Moneda de Soho',c:'#ffd23f',t:['Boulton fundó en 1788 una casa de moneda movida por vapor. En 1797 acuñó los pesados peniques «cartwheel» (rueda de carreta).','Misterio: ¿por qué una moneda tan pesada? Porque su valor debía igualar al del metal que contenía.']}}],
  kinds:{...base(S),
    sohomanufactory:(g,x,y,m)=>{box(g,x,y,16,12,S.brick,m);box(g,x,y-12,17,2,S.brick2,m);box(g,x,y-14,8,5,S.roof,m);g.fillStyle='#2a3040';[-9,-3,4,9].forEach(d=>g.fillRect(x+d,y-8,2,4))},
    sohohouse:(g,x,y,m)=>{box(g,x,y,10,12,S.cream,m);box(g,x,y-12,11,2,S.roof,m);box(g,x,y-14,6,4,S.roof,m);cols(g,x,y,m,S.cream,2,10)},
    maquina:(g,x,y,m,t)=>{box(g,x,y,8,14,S.brick,m);box(g,x,y-14,9,2,S.brick2,m);const a=Math.sin(t*3)*3;box(g,x,y-16-a,10,2,S.iron,m);box(g,x+6,y,2,24,S.brick2,m)},
    barril:(g,x,y,m)=>box(g,x,y,3,4,S.beam,m),
    boulton:(g,x,y,m,t)=>person(g,x,y,t,S.hair,S.coat,m),watt:(g,x,y,m,t)=>person(g,x,y,t+1,S.hair,S.coat2,m)}});

// Bretton Woods (New Hampshire), julio de 1944: Mount Washington Hotel, montañas, bosque.
const W=pal({g1:'#5f9a58',g2:'#558f4f',f1:'#8fae6a',f2:'#84a360',w1:'#4a86b0',w2:'#417ba3',white:'#f4f1e8',red:'#a83a34',stone:'#a8a8a0',mount:'#6a7f8f'});
export const brettonwoods=make({ground:[W.g1,W.g2],field:[W.f1,W.f2],amb:[.97,.99,1],laneP:.06,sym:['$','£','€','¥','1944','44'],symColor:'40,60,50',
  region:water(W.w1,W.w2,W.stone,.7,.03),scatter:r=>r<.12?'tree':r<.15?'lamp':null,
  landmarks:[{at:.18,side:-1,kind:'hotel',bld:1,mk:34},{at:.5,side:-1,kind:'saladeoro',bld:1,mk:22},{at:.76,side:-1,kind:'banderas',bld:1,mk:30},
    {at:.35,side:1,kind:'keynes',dk:-2,talk:{n:'John Maynard Keynes',c:'#ffd23f',t:['Keynes (1883–1946) fue el economista que encabezó la delegación británica. Su libro «Teoría general» (1936) cambió la macroeconomía.','Propuso una moneda internacional, el bancor, que no fue aceptada; prevaleció el plan estadounidense.']}},
    {at:.62,side:1,kind:'white',dk:-2,talk:{n:'Harry Dexter White',c:'#8fd3ff',t:['White (1892–1948) fue un funcionario del Tesoro de EE. UU. y el principal autor del plan estadounidense.','La conferencia terminó con acuerdos para crear el Fondo Monetario Internacional y el Banco Mundial.']}},
    {at:.9,side:1,kind:'egg',talk:{n:'Lingote de oro',c:'#ffd23f',t:['Bajo el sistema de Bretton Woods, el dólar se podía cambiar por oro a 35 dólares la onza, y las demás monedas se fijaban al dólar.','El sistema duró hasta el 15 de agosto de 1971, cuando EE. UU. suspendió la convertibilidad.']}}],
  kinds:{...base(W),
    hotel:(g,x,y,m)=>{box(g,x,y,16,12,W.white,m);box(g,x,y-12,17,2,W.red,m);box(g,x,y-14,12,2,W.red,m);tower(g,x-10,y+2,m,W.white,W.red,3,22);tower(g,x+10,y+2,m,W.white,W.red,3,22);cols(g,x,y,m,W.white,4,9)},
    saladeoro:(g,x,y,m)=>{box(g,x,y,12,10,W.white,m);box(g,x,y-10,13,2,W.red,m);box(g,x,y-12,8,2,W.red,m);g.fillStyle='#f2c24b';g.fillRect(x-5,y-8,10,4);cols(g,x,y,m,W.white,3,8)},
    banderas:(g,x,y,m,t)=>{[-6,0,6].forEach((d,i)=>{box(g,x+d,y,1,22,W.stone,m);g.fillStyle=['#c0392b','#2c5fa8','#f2f2f2'][i];g.fillRect(x+d+1,y-22,5+Math.round(Math.sin(t*3+i)),4)})},
    keynes:(g,x,y,m,t)=>person(g,x,y,t,W.hair,W.coat,m),white:(g,x,y,m,t)=>person(g,x,y,t+1,W.hair,W.coat2,m)}});

// Pisa (Italia), 1202: Piazza dei Miracoli, torre inclinada, Duomo, baptisterio, río Arno.
const P=pal({g1:'#7fae5a',g2:'#74a252',f1:'#bfc08a',f2:'#b3b47e',w1:'#5a96b8',w2:'#4f8aac',marble:'#f1ede2',marble2:'#d8d2c0',tile:'#b5543f',gold:'#e2b84a'});
export const pisa=make({ground:[P.g1,P.g2],field:[P.f1,P.f2],amb:[1,.98,.92],laneP:.07,sym:['1202','π','%','i','Σ','1,1,2'],symColor:'80,60,40',
  region:water(P.w1,P.w2,P.stone,.66,.05),scatter:r=>r<.06?'tree':r<.1?'pino':r<.13?'lamp':null,
  landmarks:[{at:.16,side:-1,kind:'torrepisa',bld:1,mk:46},{at:.44,side:-1,kind:'duomo',bld:1,mk:30},{at:.72,side:-1,kind:'bautisterio',bld:1,mk:26},
    {at:.3,side:1,kind:'fibonacci',dk:-2,talk:{n:'Leonardo de Pisa (Fibonacci)',c:'#ffd23f',t:['Nació hacia 1170. Su padre dirigía el puesto comercial de los mercaderes pisanos en Bugía (hoy Bejaia, Argelia), donde Leonardo aprendió los números indoarábigos.','En 1202 publicó el Liber Abaci, que enseñaba a calcular con esas cifras y trae problemas de intereses, cambio de monedas y reparto de ganancias.','El apodo «Fibonacci» se popularizó siglos después, en el siglo XIX.']}},
    {at:.6,side:1,kind:'mercader',dk:-2,talk:{n:'Mercader pisano (nombre desconocido)',c:'#8fd3ff',t:['Pisa era una república marítima: sus mercaderes comerciaban por todo el Mediterráneo y necesitaban convertir monedas y calcular intereses.','Los números indoarábigos hacían estas cuentas más rápidas que con números romanos.']}},
    {at:.9,side:1,kind:'egg',talk:{n:'Los conejos de Leonardo',c:'#ffd23f',t:['En el Liber Abaci aparece un problema sobre cuántas parejas de conejos habrá al cabo de un año si cada pareja engendra otra al mes siguiente. De ahí sale la sucesión 1, 1, 2, 3, 5, 8…','Es un problema de crecimiento, igual que el interés compuesto.']}}],
  kinds:{...base(P),
    torrepisa:(g,x,y,m)=>{for(let i=0;i<8;i++)box(g,x+i*.7,y-i*5,5-(i>6?1:0),5,i%2?P.marble:P.marble2,m);box(g,x+6,y-40,3,3,P.marble2,m)},
    duomo:(g,x,y,m)=>{box(g,x,y,14,10,P.marble,m);cols(g,x,y,m,P.marble2,4,9);box(g,x,y-10,15,2,P.marble2,m);dome(g,x,y-10,m,P.marble,P.tile,5,6)},
    bautisterio:(g,x,y,m)=>{box(g,x,y,10,9,P.marble,m);box(g,x,y-9,8,3,P.marble2,m);dome(g,x,y-12,m,P.marble2,P.tile,5,5)},
    pino:(g,x,y,m)=>{box(g,x,y,1,10,P.trunk,m);box(g,x,y-10,5,3,P.leaf,m)},
    fibonacci:(g,x,y,m,t)=>person(g,x,y,t,P.hair,P.coat2,m),mercader:(g,x,y,m,t)=>person(g,x,y,t+1,P.hair,P.tile,m)}});

// Venecia (Italia), 1494: laguna, basílica de San Marcos, puente de Rialto, Arsenal.
const V=pal({g1:'#a8a08a',g2:'#9d9580',f1:'#c8bfa0',f2:'#bdb494',w1:'#3f8fb0',w2:'#37839f',marble:'#efe8d6',marble2:'#d4cab0',brick:'#a8503a',gold:'#e2b84a',green:'#4f8f6a'});
export const venecia=make({ground:[V.g1,V.g2],field:[V.f1,V.f2],amb:[1,.97,.9],laneP:.05,sym:['D','H','1494','Σ','=','£'],symColor:'80,60,40',
  region:(gx,gy,fx,d)=>{const s=.5+.08*Math.sin(d*.07);return fx>s?{pal:[V.w1,V.w2],anim:1}:fx>s-.04?{pal:[V.marble2,V.marble2]}:null},
  scatter:r=>r<.05?'tree':r<.1?'lamp':r<.13?'fardo':null,
  landmarks:[{at:.14,side:-1,kind:'sanmarcos',bld:1,mk:40},{at:.42,side:-1,kind:'rialto',bld:1,mk:26},{at:.7,side:-1,kind:'arsenal',bld:1,mk:30},
    {at:.3,side:1,kind:'pacioli',dk:-2,talk:{n:'Luca Pacioli',c:'#ffd23f',t:['Pacioli (c. 1447–1517) era un fraile franciscano de Sansepolcro y profesor de matemáticas.','En 1494 se imprimió en Venecia su Summa de arithmetica, geometria, proportioni et proportionalita, con una sección sobre contabilidad por partida doble que describe el método de los mercaderes venecianos.','Leonardo da Vinci ilustró su libro «De divina proportione» (1509).']}},
    {at:.58,side:1,kind:'mercaderv',dk:-2,talk:{n:'Mercader veneciano (nombre desconocido)',c:'#8fd3ff',t:['Los mercaderes llevaban libros con dos columnas, lo que se debe y lo que se tiene a favor, para saber cuánto ganaban y cuánto debían.','Venecia comerciaba especias, seda y sal por todo el Mediterráneo; sin buenas cuentas, ningún socio confiaba en otro.']}},
    {at:.9,side:1,kind:'egg',talk:{n:'Tres libros',c:'#ffd23f',t:['Pacioli aconsejaba llevar tres libros: el memorial (apuntes del día), el diario (cada operación ordenada) y el mayor (cuentas agrupadas).','Hoy los sistemas contables siguen la misma idea: registrar, ordenar y resumir.']}}],
  kinds:{...base(V),
    sanmarcos:(g,x,y,m)=>{box(g,x,y,14,12,V.marble,m);cols(g,x,y,m,V.marble2,5,10);[-8,0,8].forEach(d=>dome(g,x+d,y-12,m,V.marble,V.green,4,5));tower(g,x+14,y+3,m,V.brick,V.green,3,36)},
    rialto:(g,x,y,m)=>{[-14,14].forEach(d=>box(g,x+d,y,3,8,V.marble,m));for(let i=-4;i<=4;i++){const h=Math.round(11-6*(i/4)**2);box(g,x+i*3,y-h,2,3,V.marble2,m)}box(g,x,y-13,15,2,V.marble,m);box(g,x,y-15,6,4,V.marble2,m);box(g,x-9,y-15,2,3,V.brick,m);box(g,x+9,y-15,2,3,V.brick,m)},
    arsenal:(g,x,y,m)=>{box(g,x,y,14,10,V.brick,m);box(g,x,y-10,15,2,V.marble2,m);tower(g,x-9,y+2,m,V.brick,V.marble2,3,18);tower(g,x+9,y+2,m,V.brick,V.marble2,3,18)},
    fardo:(g,x,y,m)=>box(g,x,y,3,3,V.brick,m),
    pacioli:(g,x,y,m,t)=>person(g,x,y,t,V.marble2,V.beam,m),mercaderv:(g,x,y,m,t)=>person(g,x,y,t+1,V.hair,V.coat2,m)}});

// Highland Park (Detroit, Míchigan), 1913: fábrica Ford diseñada por Albert Kahn, línea móvil, Modelo T.
const H=pal({g1:'#8a9a78',g2:'#7f8f6e',f1:'#a8a090',f2:'#9c9484',w1:'#6a8fa8',w2:'#5f84a0',brick:'#9a5440',glass:'#9ec4d8',steel:'#6e7580',black:'#22252b',smoke:'#b0b0b0'});
export const highland=make({ground:[H.g1,H.g2],field:[H.f1,H.f2],amb:[.98,.97,.95],laneP:.12,sym:['T','1913','$5','σ','↻','⚙'],symColor:'50,50,60',
  region:water(H.w1,H.w2,H.stone,.72,.03),scatter:r=>r<.05?'tree':r<.09?'lamp':r<.12?'chimh':null,
  landmarks:[{at:.16,side:-1,kind:'fabrica',bld:1,mk:34},{at:.44,side:-1,kind:'linea',bld:1,mk:22},{at:.7,side:-1,kind:'modelt',bld:1,mk:16},
    {at:.3,side:1,kind:'ford',dk:-2,talk:{n:'Henry Ford',c:'#ffd23f',t:['Ford (1863–1947) fundó su empresa en 1903 y lanzó el Modelo T en 1908.','El 5 de enero de 1914 anunció un pago de 5 dólares diarios para muchos de sus obreros, más del doble de lo habitual y una medida para reducir la rotación de personal.','Su fábrica fue elogiada por su eficiencia y criticada por el ritmo y la monotonía del trabajo.']}},
    {at:.58,side:1,kind:'obrero',dk:-2,talk:{n:'Obrero de la línea (nombre desconocido)',c:'#8fd3ff',t:['En la línea móvil cada persona repetía una tarea corta mientras el chasis avanzaba, lo que aumentaba la producción.','Muchos trabajadores encontraban el trabajo monótono y agotador; la productividad trajo también debates sobre las condiciones laborales.']}},
    {at:.9,side:1,kind:'egg',talk:{n:'Carta de control',c:'#ffd23f',t:['En 1924 Walter Shewhart, de Bell Labs, ideó la carta de control estadística para vigilar la variación de un proceso.','W. Edwards Deming llevó estas ideas a Japón en 1950, donde se difundieron en la industria.']}}],
  kinds:{...base(H),
    fabrica:(g,x,y,m)=>{box(g,x,y,16,14,H.brick,m);g.fillStyle='#9ec4d8';for(let i=0;i<4;i++)g.fillRect(x-9+i*5,y-11,3,7);box(g,x,y-14,17,2,H.steel,m);box(g,x+10,y,3,26,H.brick,m)},
    linea:(g,x,y,m,t)=>{box(g,x,y,18,3,H.steel,m);for(let i=0;i<3;i++){const dx=((t*6+i*12)%34)-17;box(g,x+dx,y-3,6,4,H.black,m);box(g,x+dx,y-7,4,3,H.glass,m)}box(g,x-18,y,2,10,H.steel,m);box(g,x+18,y,2,10,H.steel,m);box(g,x,y-10,19,1,H.steel,m)},
    modelt:(g,x,y,m)=>{box(g,x,y,9,5,H.black,m);box(g,x,y-5,6,4,H.glass,m);box(g,x,y-9,7,1,H.black,m);g.fillStyle='#2a2a2a';g.fillRect(x-9,y-3,4,4);g.fillRect(x+5,y-3,4,4)},
    chimh:(g,x,y,m)=>{box(g,x,y,2,14,H.brick,m);g.fillStyle='#b0b0b0';g.fillRect(x-2,y-18,4,3)},
    ford:(g,x,y,m,t)=>person(g,x,y,t,H.hair,H.black,m),obrero:(g,x,y,m,t)=>person(g,x,y,t+1,H.hair,H.coat,m)}});

// Londres (Reino Unido), 1858: Támesis, colectores de Bazalgette, bomba de Broad Street, Crossness.
const L=pal({g1:'#8aa070',g2:'#7f9566',f1:'#b0aa88',f2:'#a59f7e',w1:'#7a8a6a',w2:'#6f7f60',brick:'#a8845a',brick2:'#7d5f40',stone:'#b8b2a0',iron:'#3a4048',roof:'#5a5048'});
export const londres=make({ground:[L.g1,L.g2],field:[L.f1,L.f2],amb:[.97,.97,.92],laneP:.08,sym:['H₂O','1858','🜄','km','♻','17'],symColor:'50,70,50',
  region:water(L.w1,L.w2,L.stone,.62,.05),scatter:r=>r<.05?'tree':r<.1?'lamp':r<.13?'casal':null,
  landmarks:[{at:.16,side:-1,kind:'crossness',bld:1,mk:36},{at:.44,side:-1,kind:'embankment',bld:1,mk:20},{at:.7,side:-1,kind:'bomba',bld:1,mk:14},
    {at:.32,side:1,kind:'bazalgette',dk:-2,talk:{n:'Joseph Bazalgette',c:'#ffd23f',t:['Bazalgette (1819–1891) fue ingeniero jefe de la Junta Metropolitana de Obras de Londres.','Tras el Gran Hedor de 1858, su plan fue aprobado: unos 130 km de colectores interceptores que desviaban las aguas negras hacia el este, y unos 1 800 km de alcantarillas de calle.','El último gran brote de cólera en Londres fue en 1866.']}},
    {at:.6,side:1,kind:'snow',dk:-2,talk:{n:'John Snow',c:'#8fd3ff',t:['Snow (1813–1858) fue médico. En 1854 mapeó los casos de cólera del barrio de Soho y los relacionó con la bomba de agua de Broad Street.','Murió en 1858, el año del Gran Hedor, sin ver la nueva red de alcantarillado.']}},
    {at:.9,side:1,kind:'egg',talk:{n:'Ladrillos escondidos',c:'#ffd23f',t:['Para los colectores de Londres se usaron más de 300 millones de ladrillos.','Muchos siguen en uso más de 150 años después. Misterio: la obra se diseñó con capacidad de sobra para la población de entonces; esa previsión explica su longevidad.']}}],
  kinds:{...base(L),
    crossness:(g,x,y,m)=>{box(g,x,y,12,10,L.brick,m);box(g,x,y-10,13,2,L.roof,m);box(g,x+10,y,3,26,L.brick2,m);g.fillStyle='#2a3040';[-6,-1,4].forEach(d=>g.fillRect(x+d,y-8,2,4))},
    embankment:(g,x,y,m)=>{box(g,x,y,18,8,L.stone,m);for(let i=0;i<5;i++){box(g,x-12+i*6,y-8,1,7,L.iron,m);box(g,x-12+i*6,y-15,2,2,'#f2c24b',m)}box(g,x,y-8,17,1,L.iron,m);box(g,x,y-15,17,1,L.iron,m)},
    bomba:(g,x,y,m)=>{box(g,x,y,3,6,L.stone,m);box(g,x,y-6,2,10,L.iron,m);box(g,x,y-16,5,2,L.iron,m);box(g,x+6,y-12,5,1,L.iron,m);box(g,x+10,y-10,1,6,L.iron,m)},
    casal:(g,x,y,m)=>house(g,x,y,m,L.brick,L.roof,7,8),
    bazalgette:(g,x,y,m,t)=>person(g,x,y,t,L.hair,L.coat,m),snow:(g,x,y,m,t)=>person(g,x,y,t+1,L.hair,L.coat2,m)}});

// Palo Alto (California), 1939–1965: garaje de HP, Universidad de Stanford, Fairchild.
const A=pal({g1:'#b8b070',g2:'#aca564',f1:'#c9bf80',f2:'#bdb374',w1:'#4a90b8',w2:'#4285ae',wood:'#b08a5a',wood2:'#8a6a40',white:'#f4f1e8',glass:'#8fc0d8',sand:'#d8b878',tile:'#b5543f'});
export const paloalto=make({ground:[A.g1,A.g2],field:[A.f1,A.f2],amb:[1,.98,.9],laneP:.07,sym:['Si','2ⁿ','1965','HP','↗','0 1'],symColor:'70,60,30',
  region:water(A.w1,A.w2,A.sand,.72,.03),scatter:r=>r<.07?'tree':r<.1?'lamp':r<.13?'eucalipto':null,
  landmarks:[{at:.16,side:-1,kind:'garage',bld:1,mk:20},{at:.44,side:-1,kind:'hoovertower',bld:1,mk:48},{at:.7,side:-1,kind:'fairchild',bld:1,mk:24},
    {at:.3,side:1,kind:'moore',dk:-2,talk:{n:'Gordon Moore',c:'#ffd23f',t:['Moore (1929–2023) era químico. En 1957 fue cofundador de Fairchild Semiconductor y en 1968 fundó Intel con Robert Noyce.','El 19 de abril de 1965 publicó en la revista Electronics su observación sobre cómo crecía el número de componentes por circuito integrado. En 1975 la ajustó a una duplicación cada dos años.']}},
    {at:.58,side:1,kind:'hewlett',dk:-2,talk:{n:'Bill Hewlett y David Packard',c:'#8fd3ff',t:['Hewlett y Packard, graduados de Stanford, fundaron HP en 1939 con un capital inicial de unos 538 dólares y un garaje de Palo Alto.','Su primer producto fue un oscilador de audio; Walt Disney Studios compró ocho para la película «Fantasía» (1940).','Su profesor Frederick Terman los animó a abrir su empresa.']}},
    {at:.9,side:1,kind:'egg',talk:{n:'Predicción en un chip',c:'#ffd23f',t:['En su artículo de 1965, Moore estimó que para 1975 un solo circuito integrado podría tener unos 65 000 componentes.','Fue una extrapolación basada en pocos años de datos. Misterio: ¿por qué se cumplió tanto tiempo? Por inversión, ingeniería y la expectativa misma de la industria.']}}],
  kinds:{...base(A),
    garage:(g,x,y,m)=>{box(g,x,y,11,10,A.wood,m);box(g,x,y-10,12,2,A.wood2,m);box(g,x,y-12,8,2,A.wood2,m);box(g,x,y-14,4,2,A.wood2,m);g.fillStyle='#4a3520';g.fillRect(x-4,y-8,8,8);g.fillStyle='#f2c24b';g.fillRect(x-2,y-6,4,1)},
    hoovertower:(g,x,y,m)=>{box(g,x,y,4,36,A.sand,m);box(g,x,y-36,3,4,A.wood2,m);box(g,x,y-40,2,6,A.tile,m);box(g,x,y,10,6,A.sand,m)},
    fairchild:(g,x,y,m)=>{box(g,x,y,13,10,A.white,m);g.fillStyle='#8fc0d8';for(let i=0;i<4;i++)g.fillRect(x-7+i*4,y-8,3,5);box(g,x,y-10,14,2,A.wood2,m)},
    eucalipto:(g,x,y,m)=>{box(g,x,y,1,14,A.wood,m);box(g,x,y-14,5,4,A.leaf,m)},
    moore:(g,x,y,m,t)=>person(g,x,y,t,A.hair,A.coat,m),hewlett:(g,x,y,m,t)=>person(g,x,y,t+1,A.hair,A.coat2,m)}});

// Querétaro (México), 1916–1917: Teatro de la República (sede del Congreso Constituyente), acueducto colonial, convento de la Santa Cruz.
const Q=pal({g1:'#9aa86a',g2:'#8f9d60',f1:'#c4b880',f2:'#b9ac74',w1:'#5a96a8',w2:'#4f8a9c',cantera:'#d9a08a',cantera2:'#b87e6a',stone:'#c9b8a0',roof:'#a8503a',white:'#f1e9d8'});
export const queretaro=make({ground:[Q.g1,Q.g2],field:[Q.f1,Q.f2],amb:[1,.97,.91],laneP:.06,sym:['123','8h','1917','ISO','NOM','§'],symColor:'90,50,40',
  region:water(Q.w1,Q.w2,Q.stone,.7,.03),scatter:r=>r<.06?'tree':r<.1?'lamp':r<.13?'nopal':null,
  landmarks:[{at:.16,side:-1,kind:'teatro',bld:1,mk:34},{at:.44,side:-1,kind:'acueducto',bld:1,mk:40},{at:.72,side:-1,kind:'convento',bld:1,mk:28},
    {at:.32,side:1,kind:'rouaix',dk:-2,talk:{n:'Pastor Rouaix',c:'#ffd23f',t:['Rouaix (1874–1950) fue ingeniero y político de Durango. Participó en el Congreso Constituyente de 1916–1917.','Coordinó los trabajos para redactar el artículo 123, que reconoció derechos del trabajo como la jornada máxima de ocho horas.','Después fue secretario de Fomento, Colonización e Industria.']}},
    {at:.6,side:1,kind:'cronista',dk:-2,talk:{n:'Cronista del Congreso (nombre desconocido)',c:'#8fd3ff',t:['El Congreso Constituyente sesionó en Querétaro desde el 1 de diciembre de 1916 hasta el 31 de enero de 1917, en el teatro que hoy se llama de la República.','La Constitución se promulgó el 5 de febrero de 1917 y sigue siendo la vigente, con muchas reformas.']}},
    {at:.9,side:1,kind:'egg',talk:{n:'Sello de calidad',c:'#ffd23f',t:['ISO, la Organización Internacional de Normalización, comenzó a funcionar en 1947. Su norma ISO 9001 sobre gestión de la calidad se publicó por primera vez en 1987.','En México, las Normas Oficiales Mexicanas (NOM) son obligatorias y las normas mexicanas (NMX) son voluntarias. Misterio: una norma no sustituye al criterio, solo fija un mínimo común.']}}],
  kinds:{...base(Q),
    teatro:(g,x,y,m)=>{box(g,x,y,14,12,Q.cantera,m);cols(g,x,y,m,Q.white,4,10);box(g,x,y-12,15,2,Q.cantera2,m);box(g,x,y-14,9,3,Q.cantera2,m)},
    acueducto:(g,x,y,m)=>{for(let i=-3;i<=3;i++)box(g,x+i*5,y,2,22,Q.cantera,m);box(g,x,y-22,17,2,Q.cantera2,m);for(let i=-3;i<3;i++)box(g,x+i*5+2,y-12,1,8,Q.g1,m)},
    convento:(g,x,y,m)=>{box(g,x,y,12,10,Q.cantera,m);box(g,x,y-10,13,2,Q.roof,m);tower(g,x+10,y+2,m,Q.cantera,Q.roof,3,22)},
    nopal:(g,x,y,m)=>{box(g,x,y,2,4,Q.leaf,m);box(g,x+2,y-4,2,3,Q.leaf,m)},
    rouaix:(g,x,y,m,t)=>person(g,x,y,t,Q.hair,Q.coat,m),cronista:(g,x,y,m,t)=>person(g,x,y,t+1,Q.hair,Q.coat2,m)}});
