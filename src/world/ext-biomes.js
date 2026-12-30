// Biomas de las unidades de Álgebra Superior y de las secciones nuevas de Cálculo.
// Fábrica común: cada bioma declara paleta, edificios (bld:1 con curiosidades), personajes (talk) y un secreto escondido.
// Datos históricos verificables; donde no se conoce el nombre se indica. Fuentes en docs/curriculo-unidades-1-y-2.md.
import {rnd,box,palette} from './iso.js';
import {person} from './char.js';
const house=(g,x,y,m,w,r,a=8,h=9)=>{box(g,x,y,a,h,w,m);box(g,x,y-h,a+1,2,r,m);box(g,x,y-h-2,a-2,2,r,m);box(g,x,y-h-4,a-5,2,r,m)};
const tower=(g,x,y,m,w,c,a=4,h=24)=>{box(g,x,y,a,h,w,m);box(g,x,y-h,a-1,2,c,m);box(g,x,y-h-2,a-2,3,c,m);box(g,x,y-h-5,1,3,c,m)};
const cols=(g,x,y,m,c,n=3,h=14)=>{for(let i=0;i<n;i++)box(g,x+i*6-n*3,y,2,h,c,m);box(g,x,y-h,n*3+2,2,c,m)};
const tree=(g,x,y,m,tr,lf,h=7,r=6)=>{box(g,x,y,2,h,tr,m);box(g,x,y-h,r,r+2,lf,m)};
const dome=(g,x,y,m,w,c,a=8,h=8)=>{box(g,x,y,a,h,w,m);box(g,x,y-h,a-1,3,c,m);box(g,x,y-h-3,a-3,3,c,m);box(g,x,y-h-6,1,3,c,m)};
const glow=(g,x,y,t,c)=>{g.fillStyle=c;if(Math.sin(t*3)>-.3)g.fillRect(x-1,y-28,2,3)};
function make(o){
  const fxs=o.sym,fc=o.symColor;
  return {ground:o.ground,field:o.field,amb:o.amb,laneP:o.laneP,lanes:o.lanes||[],region:o.region,scatter:o.scatter,landmarks:o.landmarks,
    draw:(g,k,x,y,m,t)=>o.kinds[k]?.(g,x,y,m,t),
    fx(g,W,H,t,wt){g.font='10px monospace';g.textAlign='center';
      for(let i=0;i<fxs.length;i++){const p=(t*.06+i/fxs.length)%1,yy=H-p*H,a=wt(yy)*Math.sin(p*Math.PI)*.8;if(a<.05)continue;
        g.fillStyle=`rgba(${fc},${a})`;g.fillText(fxs[i],rnd(i+3)*W*.9+W*.05+Math.sin(t+i)*5,yy)}}};
}
const lane=(p,s=.7)=>({pal:p,anim:false,sp:s,obj:(g,x,y,m)=>box(g,x,y,3,2,[120,90,60],m)});

// Basilea (Suiza), 1683–1748: Rin, Münster de arenisca roja, Ayuntamiento rojo, familia Bernoulli y Euler.
const B=palette({g1:'#7fae5a',g2:'#74a252',f1:'#c9b46a',f2:'#bda45c',w1:'#4d92c9',w2:'#4486bd',red:'#b4584a',red2:'#8f3f35',beam:'#5a3d2a',plaster:'#e4dcc4',roof:'#9a4a3a',trunk:'#6b4429',leaf:'#4f8f45',stone:'#b8b0a0',hair:'#3a2a20',coat:'#44506a',coat2:'#6a3f3f',gold:'#f2c24b'});
export const basilea=make({ground:[B.g1,B.g2],field:[B.f1,B.f2],amb:[1,.98,.96],laneP:.1,sym:['e','ln','Σ','∞','π','eˣ'],symColor:'40,50,90',
  region:(gx,gy,fx,d)=>{const s=.62+.05*Math.sin(d*.07);return fx>s?{pal:[B.w1,B.w2],anim:1}:fx>s-.06?{pal:[B.stone,B.stone]}:null},
  scatter:r=>r<.06?'tree':r<.1?'timber':r<.13?'lamp':null,
  landmarks:[{at:.15,side:-1,kind:'munster',bld:1,mk:44},{at:.4,side:-1,kind:'rathaus',bld:1,mk:28},{at:.62,side:-1,kind:'timber',bld:1,mk:22,fact:'casabasilea'},
    {at:.3,side:1,kind:'jacob',dk:-2,talk:{n:'Jacob Bernoulli',c:'#ffd23f',t:['Nací en Basilea en 1655. Estudié el interés compuesto: si capitalizas cada vez más seguido, el resultado se acerca a un límite.','Ese límite es el número que hoy llamamos e (lo publiqué en 1683, sin ponerle nombre).','Mi libro Ars Conjectandi, sobre probabilidad, apareció después de mi muerte, en 1713.']}},
    {at:.55,side:1,kind:'euler',dk:-2,talk:{n:'Leonhard Euler',c:'#8fd3ff',t:['Nací en Basilea en 1707 y estudié con Johann Bernoulli en la universidad.','En 1735 resolví el problema de Basilea: la suma de 1/n² vale π²/6.','Pasé gran parte de mi vida en San Petersburgo y Berlín, y perdí la vista de un ojo y luego casi por completo, pero seguí trabajando.']}},
    {at:.88,side:1,kind:'egg',talk:{n:'Piedra misteriosa',c:'#ffd23f',t:['Alguien grabó 2,718281828… en esta piedra. Los primeros decimales de e parecen repetirse («1828 1828»), ¡pero es casualidad!','e es irracional: sus decimales no se repiten nunca.']}}],
  kinds:{munster:(g,x,y,m)=>{box(g,x,y,12,16,B.red,m);box(g,x,y-16,13,3,B.red2,m);box(g,x,y-19,9,3,B.red2,m);tower(g,x-8,y+3,m,B.red,B.red2,4,32);tower(g,x+8,y+3,m,B.red,B.red2,4,28);g.fillStyle='#2a3040';g.fillRect(x-1,y-8,3,6)},
    rathaus:(g,x,y,m)=>{box(g,x,y,14,12,B.red,m);box(g,x,y-12,15,2,B.red2,m);box(g,x,y-14,9,6,B.red2,m);g.fillStyle=`rgb(240,200,70)`;g.fillRect(x-2,y-8,4,2);g.fillStyle='#2a3040';[-8,-2,5].forEach(d=>g.fillRect(x+d,y-8,2,4))},
    timber:(g,x,y,m)=>{house(g,x,y,m,B.plaster,B.roof,8,9);box(g,x,y-4,8,1,B.beam,m)},
    tree:(g,x,y,m)=>tree(g,x,y,m,B.trunk,B.leaf),lamp:(g,x,y,m)=>{box(g,x,y,2,8,B.beam,m);g.fillStyle='#f2c24b';g.fillRect(x-1,y-11,3,3)},
    jacob:(g,x,y,m,t)=>{person(g,x,y,t,B.hair,B.coat,m);g.fillStyle='#f4ecd0';g.fillRect(x+4,y-8,3,2)},
    euler:(g,x,y,m,t)=>{person(g,x,y+0,t+1,B.hair,B.coat2,m)},
    egg:(g,x,y,m,t)=>{box(g,x,y,3,4,B.stone,m);g.fillStyle=Math.sin(t*4)>0?'#ffd23f':'#fff';g.fillRect(x-1,y-9,2,2)}}});

// Alejandría (Egipto), c. 300 a. C.: Museo y Biblioteca, el Faro, mármol y columnas; Euclides.
const A=palette({s1:'#e2c98e',s2:'#d8bd80',f1:'#c6b46a',f2:'#bba95e',w1:'#3f93c7',w2:'#3787bb',marble:'#efe8d6',marble2:'#d9d0ba',blue:'#3b6ea8',palm:'#4f9a46',trunk:'#7a5a34',hair:'#2a1f18',tun:'#e9e1cf',tun2:'#6a4a8a',skin:'#c99a70'});
export const alejandria=make({ground:[A.s1,A.s2],field:[A.f1,A.f2],amb:[1,.96,.86],laneP:.06,sym:['∴','△','⊥','∥','∃','∀'],symColor:'70,50,20',
  region:(gx,gy,fx,d)=>{const s=.66+.04*Math.sin(d*.08);return fx>s?{pal:[A.w1,A.w2],anim:1}:fx>s-.06?{pal:[A.s2,A.s1]}:null},
  scatter:r=>r<.05?'palm':r<.09?'column':r<.12?'scroll':null,
  landmarks:[{at:.12,side:-1,kind:'faro',bld:1,mk:60},{at:.38,side:-1,kind:'museo',bld:1,mk:30},{at:.65,side:-1,kind:'biblioteca',bld:1,mk:28},
    {at:.5,side:1,kind:'euclides',dk:-2,talk:{n:'Euclides',c:'#ffd23f',t:['Enseñé en Alejandría hacia el 300 a. C. De mi vida se sabe muy poco: ni dónde nací ni cuándo morí.','Mis Elementos parten de definiciones y axiomas, y de ahí deducen cada resultado con una demostración.','En el Libro IX demuestro que hay infinitos primos; en el VII describo el algoritmo para hallar el máximo común divisor.']}},
    {at:.8,side:1,kind:'egg',talk:{n:'Papiro escondido',c:'#ffd23f',t:['Un papiro enrollado dice: «No hay camino real hacia la geometría». La frase se atribuye a Euclides, pero la fuente es tardía y dudosa.','Misterio: ¿cuántos libros de los Elementos tenía? Trece.']}}],
  kinds:{faro:(g,x,y,m)=>{box(g,x,y,8,14,A.marble,m);box(g,x,y-14,6,16,A.marble2,m);box(g,x,y-30,4,10,A.marble,m);g.fillStyle='#ffb347';g.fillRect(x-1,y-44,3,3)},
    museo:(g,x,y,m)=>{box(g,x,y,14,10,A.marble,m);cols(g,x,y,m,A.marble2,4,12);box(g,x,y-12,12,2,A.blue,m)},
    biblioteca:(g,x,y,m)=>{box(g,x,y,12,9,A.marble2,m);box(g,x,y-9,13,2,A.marble,m);g.fillStyle='#6a4a2a';[-6,-2,3].forEach(d=>g.fillRect(x+d,y-7,2,5))},
    palm:(g,x,y,m)=>{box(g,x,y,2,10,A.trunk,m);box(g,x,y-10,6,3,A.palm,m)},column:(g,x,y,m)=>{box(g,x,y,2,10,A.marble,m);box(g,x,y-10,3,2,A.marble2,m)},
    scroll:(g,x,y,m)=>box(g,x,y,3,2,A.marble2,m),
    euclides:(g,x,y,m,t)=>{person(g,x,y,t,A.hair,A.tun,m,A.skin);g.fillStyle='#8a6a3a';g.fillRect(x+4,y-4,6,1)},
    egg:(g,x,y,m,t)=>{box(g,x,y,3,4,A.marble2,m);glow(g,x,y+14,t,'#ffd23f')}}});

// Bagdad (Irak), c. 820: Casa de la Sabiduría, cúpulas, Tigris, palmeras; Al-Juarismi.
const G=palette({s1:'#d9c48a',s2:'#cfb87c',f1:'#9fb05a',f2:'#92a550',w1:'#4a95b8',w2:'#418aac',adobe:'#cdb07a',dome:'#3f86a8',dome2:'#d9b84a',palm:'#4f9a46',trunk:'#7a5a34',hair:'#1f140e',robe:'#f0e8d0',robe2:'#2f5f7f',skin:'#b98a5f'});
export const bagdad=make({ground:[G.s1,G.s2],field:[G.f1,G.f2],amb:[1,.95,.82],laneP:.06,sym:['x','x²','=','al-jabr','√','0'],symColor:'80,60,20',
  region:(gx,gy,fx,d)=>{const s=.64+.05*Math.sin(d*.09);return fx>s?{pal:[G.w1,G.w2],anim:1}:fx>s-.06?{pal:[G.f1,G.f2]}:null},
  scatter:r=>r<.06?'palm':r<.1?'adobe':r<.13?'jar':null,
  landmarks:[{at:.15,side:-1,kind:'sabiduria',bld:1,mk:34},{at:.45,side:-1,kind:'mezquita',bld:1,mk:30},{at:.7,side:-1,kind:'adobe',bld:1,mk:20,fact:'mercado'},
    {at:.4,side:1,kind:'juarismi',dk:-2,talk:{n:'Al-Juarismi',c:'#ffd23f',t:['Trabajé en Bagdad, en la Casa de la Sabiduría, hacia el año 820, durante el califato de al-Ma’mún.','Mi libro sobre al-jabr y al-muqābala resuelve ecuaciones con reglas generales y figuras geométricas. De al-jabr viene la palabra «álgebra».','Mi nombre, latinizado como «Algoritmi», dio origen a la palabra «algoritmo».']}},
    {at:.85,side:1,kind:'egg',talk:{n:'Tablilla con un círculo',c:'#ffd23f',t:['Un escriba dibujó un pequeño círculo vacío entre dos números. En esa época, el cero como marca de posición se difundía por el mundo islámico a partir de textos indios.','Misterio: ¿para qué sirve un círculo que significa «nada»?']}}],
  kinds:{sabiduria:(g,x,y,m)=>{box(g,x,y,14,12,G.adobe,m);dome(g,x,y-12,m,G.adobe,G.dome,8,4);g.fillStyle='#4a3320';g.fillRect(x-1,y-6,3,6);g.fillStyle='#6a4a2a';[-8,-4,3,7].forEach(d=>g.fillRect(x+d,y-9,2,3))},
    mezquita:(g,x,y,m)=>{box(g,x,y,12,10,G.adobe,m);dome(g,x,y-10,m,G.adobe,G.dome,8,5);tower(g,x+10,y+2,m,G.adobe,G.dome2,2,26)},
    adobe:(g,x,y,m)=>{box(g,x,y,8,8,G.adobe,m);box(g,x,y-8,9,1,G.dome2,m)},palm:(g,x,y,m)=>{box(g,x,y,2,10,G.trunk,m);box(g,x,y-10,6,3,G.palm,m)},
    jar:(g,x,y,m)=>box(g,x,y,2,4,[170,100,60],m),
    juarismi:(g,x,y,m,t)=>{person(g,x,y,t,G.hair,G.robe,m,G.skin);box(g,x,y-16,5,3,G.robe2,m)},
    egg:(g,x,y,m,t)=>{box(g,x,y,3,3,G.adobe,m);g.strokeStyle=Math.sin(t*3)>0?'#ffd23f':'#fff';g.strokeRect(x-2,y-9,4,4)}}});

// Gotinga (Alemania), 1801–c. 1925: observatorio y universidad; Gauss (1807–1855) y Hilbert (desde 1895).
const T=palette({g1:'#6fa456',g2:'#659a4e',f1:'#c4b868',f2:'#b8ac5c',stone:'#c9c0a8',roof:'#6a4a52',beam:'#5a3d2a',plaster:'#ebe2c8',trunk:'#6b4429',leaf:'#4a8a40',hair:'#4a4a4a',hair2:'#2a1f18',coat:'#2f3f5a',coat2:'#5a4a3a',lamp:'#f2c24b'});
export const gottingen=make({ground:[T.g1,T.g2],field:[T.f1,T.f2],amb:[1,.98,.95],laneP:.05,sym:['i','≡','∈','ℵ','∅','ℂ'],symColor:'50,40,80',
  scatter:r=>r<.06?'tree':r<.1?'timber':r<.13?'lamp':null,
  landmarks:[{at:.14,side:-1,kind:'observatorio',bld:1,mk:34},{at:.4,side:-1,kind:'aula',bld:1,mk:30},{at:.66,side:-1,kind:'timber',bld:1,mk:22,fact:'casagotinga'},
    {at:.3,side:1,kind:'gauss',dk:-2,talk:{n:'Carl Friedrich Gauss',c:'#ffd23f',t:['Publiqué las Disquisitiones Arithmeticae en 1801, con 24 años. Ahí introduje la notación a ≡ b (mod n).','Dirigí el observatorio de Gotinga desde 1807 hasta mi muerte, en 1855.','En 1831 expliqué los números complejos como puntos de un plano; antes, muchos desconfiaban de ellos.']}},
    {at:.58,side:1,kind:'hilbert',dk:-2,talk:{n:'David Hilbert',c:'#8fd3ff',t:['Fui profesor en Gotinga desde 1895. Defendí con fuerza la teoría de conjuntos de Cantor.','En 1900 propuse 23 problemas para el siglo XX. Se atribuye a mi curso de 1924 el hotel con infinitas habitaciones.']}},
    {at:.9,side:1,kind:'egg',talk:{n:'Buzón de Gotinga',c:'#ffd23f',t:['Un buzón guarda una carta sin abrir: «Si un hotel infinito está lleno, ¿cabe un huésped más?».','Sí: cada huésped pasa de la habitación n a la n + 1.']}}],
  kinds:{observatorio:(g,x,y,m)=>{box(g,x,y,12,12,T.stone,m);dome(g,x,y-12,m,T.stone,[110,110,125],6,5);g.fillStyle='#3a4a5c';[-6,0,6].forEach(d=>g.fillRect(x+d,y-8,2,4))},
    aula:(g,x,y,m)=>{box(g,x,y,14,10,T.plaster,m);cols(g,x,y,m,T.stone,3,10);box(g,x,y-12,12,3,T.roof,m)},
    timber:(g,x,y,m)=>{house(g,x,y,m,T.plaster,T.roof,8,9);box(g,x,y-4,8,1,T.beam,m)},
    tree:(g,x,y,m)=>tree(g,x,y,m,T.trunk,T.leaf),lamp:(g,x,y,m)=>{box(g,x,y,2,8,T.beam,m);g.fillStyle='#f2c24b';g.fillRect(x-1,y-11,3,3)},
    gauss:(g,x,y,m,t)=>person(g,x,y,t,T.hair,T.coat,m),hilbert:(g,x,y,m,t)=>person(g,x,y,t+1,T.hair2,T.coat2,m),
    egg:(g,x,y,m,t)=>{box(g,x,y,3,5,[150,60,50],m);glow(g,x,y+14,t,'#ffd23f')}}});

// París, 1654: Pascal y Fermat intercambian cartas sobre el reparto de apuestas; nace el cálculo de probabilidades.
const P=palette({g1:'#7aa85a',g2:'#6f9c52',f1:'#c9b868',f2:'#bdac5c',w1:'#4f86b8',w2:'#4679ab',stone:'#d0c6ae',roof:'#5f6a7a',wood:'#6b4429',leaf:'#4a8a40',hair:'#3a2a20',coat:'#3a3a4a',coat2:'#6a3a3a',gold:'#f2c24b'});
export const pascal=make({ground:[P.g1,P.g2],field:[P.f1,P.f2],amb:[1,.97,.93],laneP:.05,sym:['C','!','△','1','2','3'],symColor:'60,40,60',
  region:(gx,gy,fx,d)=>{const s=.66+.04*Math.sin(d*.08);return fx>s?{pal:[P.w1,P.w2],anim:1}:fx>s-.06?{pal:[P.stone,P.stone]}:null},
  scatter:r=>r<.06?'tree':r<.1?'casa':r<.13?'dice':null,
  landmarks:[{at:.15,side:-1,kind:'portroyal',bld:1,mk:30},{at:.42,side:-1,kind:'pontneuf',bld:1,mk:18,fact:'pontneuf'},{at:.68,side:-1,kind:'casa',bld:1,mk:22,fact:'casaparis'},
    {at:.35,side:1,kind:'pascal',dk:-2,talk:{n:'Blaise Pascal',c:'#ffd23f',t:['Nací en 1623. En 1654 escribí sobre el «triángulo aritmético»: una tabla donde cada número es la suma de los dos de arriba.','Ese mismo año intercambié cartas con Pierre de Fermat sobre cómo repartir justamente las apuestas de un juego interrumpido.','Construí una calculadora mecánica, la Pascalina, para ayudar a mi padre con sus cuentas.']}},
    {at:.6,side:1,kind:'fermat',dk:-2,talk:{n:'Pierre de Fermat',c:'#8fd3ff',t:['Era magistrado en Toulouse y matemático por afición; escribíamos por carta con Pascal en 1654.','Mi pequeño teorema dice que, si p es primo, a^(p−1) deja resto 1 al dividirlo entre p (si p no divide a a).']}},
    {at:.9,side:1,kind:'egg',talk:{n:'Dados sobre la mesa',c:'#ffd23f',t:['Dos dados dan 36 combinaciones. La suma 7 aparece 6 veces; la suma 2, solo una.','Misterio: ¿por qué un jugador de la época perdía con una apuesta que creía justa? Esa pregunta inspiró las cartas de 1654.']}}],
  kinds:{portroyal:(g,x,y,m)=>{box(g,x,y,12,12,P.stone,m);box(g,x,y-12,13,2,P.roof,m);box(g,x,y-14,9,3,P.roof,m);tower(g,x+8,y+2,m,P.stone,P.roof,2,22);g.fillStyle='#3a4a5c';[-6,-1,4].forEach(d=>g.fillRect(x+d,y-8,2,4))},
    pontneuf:(g,x,y,m)=>{box(g,x,y,14,3,P.stone,m);for(let i=-1;i<=1;i++)box(g,x+i*10,y+3,3,3,P.stone,m)},
    casa:(g,x,y,m)=>house(g,x,y,m,P.stone,P.roof,8,10),tree:(g,x,y,m)=>tree(g,x,y,m,P.wood,P.leaf),
    dice:(g,x,y,m)=>{box(g,x,y,2,3,[240,240,240],m);g.fillStyle='#222';g.fillRect(x,y-4,1,1)},
    pascal:(g,x,y,m,t)=>person(g,x,y,t,P.hair,P.coat,m),fermat:(g,x,y,m,t)=>person(g,x,y,t+1,P.hair,P.coat2,m),
    egg:(g,x,y,m,t)=>{box(g,x,y,4,4,[245,245,245],m);g.fillStyle=Math.sin(t*3)>0?'#ffd23f':'#222';g.fillRect(x-1,y-8,2,2)}}});

// París, 1847: Academia de Ciencias en el Instituto de Francia (cúpula), Sena y bouquinistes; Cauchy.
const I=palette({g1:'#78a35a',g2:'#6d9752',f1:'#c3b46a',f2:'#b7a860',w1:'#4d80b0',w2:'#4474a4',stone:'#d6cdb6',cupola:'#5a7a8a',roof:'#5a5f6e',wood:'#6b4429',leaf:'#4f8a45',hair:'#2f2a28',coat:'#2a2f3f',green:'#3a6a4a'});
export const instituto=make({ground:[I.g1,I.g2],field:[I.f1,I.f2],amb:[.98,.97,1],laneP:.05,sym:['∇','∂','∫','η','→','min'],symColor:'50,60,100',
  region:(gx,gy,fx,d)=>{const s=.66+.04*Math.sin(d*.08);return fx>s?{pal:[I.w1,I.w2],anim:1}:fx>s-.06?{pal:[I.stone,I.stone]}:null},
  scatter:r=>r<.06?'tree':r<.1?'stall':r<.13?'lamp':null,
  landmarks:[{at:.15,side:-1,kind:'instituto',bld:1,mk:40},{at:.42,side:-1,kind:'notredame',bld:1,mk:36,fact:'notredame2'},{at:.68,side:-1,kind:'stall',bld:1,mk:16,fact:'bouquiniste'},
    {at:.4,side:1,kind:'cauchy',dk:-2,talk:{n:'Augustin-Louis Cauchy',c:'#ffd23f',t:['Nací en 1789 y fui ingeniero antes que matemático. En 1821 publiqué un curso de análisis que fijó una definición rigurosa de límite.','El 18 de octubre de 1847 presenté ante la Academia de Ciencias un método para resolver sistemas de ecuaciones avanzando paso a paso, en dirección de máxima bajada.','Hoy esa idea, el descenso de gradiente, entrena redes neuronales.']}},
    {at:.88,side:1,kind:'egg',talk:{n:'Mapa de curvas de nivel',c:'#ffd23f',t:['Alguien dibujó curvas de nivel sobre un mapa. Donde las curvas se juntan, la pendiente es mayor.','Misterio: el gradiente siempre cruza esas curvas en ángulo recto.']}}],
  kinds:{instituto:(g,x,y,m)=>{box(g,x,y,14,12,I.stone,m);cols(g,x,y,m,I.stone,3,12);dome(g,x,y-12,m,I.stone,I.cupola,8,5);g.fillStyle='#3a4a5c';[-8,6].forEach(d=>g.fillRect(x+d,y-8,2,4))},
    notredame:(g,x,y,m)=>{box(g,x,y,12,18,I.stone,m);tower(g,x-6,y+2,m,I.stone,I.roof,4,30);tower(g,x+6,y+2,m,I.stone,I.roof,4,30)},
    stall:(g,x,y,m)=>{box(g,x,y,4,4,I.green,m);box(g,x,y-4,5,1,I.wood,m)},tree:(g,x,y,m)=>tree(g,x,y,m,I.wood,I.leaf),
    lamp:(g,x,y,m)=>{box(g,x,y,2,8,I.wood,m);g.fillStyle='#f2c24b';g.fillRect(x-1,y-11,3,3)},
    cauchy:(g,x,y,m,t)=>person(g,x,y,t,I.hair,I.coat,m),
    egg:(g,x,y,m,t)=>{box(g,x,y,4,2,I.stone,m);g.strokeStyle=Math.sin(t*3)>0?'#ffd23f':'#fff';g.strokeRect(x-3,y-8,6,4)}}});
