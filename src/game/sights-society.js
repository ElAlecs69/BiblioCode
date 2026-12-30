// Estructuras históricas de la Unidad 3 para el modo aventura (misma convención que sights.js).
const R=(g,x,by,dx,dy,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+dx),Math.round(by-dy-h),w,h)};
const dome=(g,x,by,dx,dy,w,c)=>{for(let i=0;i<w/2;i++)R(g,x,by,dx+i,dy+i,w-2*i,1,c)};
export const SIGHTS_SOCIETY={
  ironbridge(g,x,by){R(g,x,by,0,0,6,14,'#4a4f58');R(g,x,by,48,0,6,14,'#4a4f58');R(g,x,by,0,14,54,3,'#2f333a');for(let i=0;i<9;i++)R(g,x,by,6+i*4,3,2,11,'#4a4f58')},
  horno(g,x,by){R(g,x,by,0,0,22,18,'#a2563f');R(g,x,by,4,18,14,10,'#7d3f2f');R(g,x,by,8,28,6,8,'#7d3f2f');R(g,x,by,8,5,6,6,'#ff9a2e')},
  vab(g,x,by){R(g,x,by,0,0,54,36,'#f2f2f2');R(g,x,by,0,36,54,3,'#9aa0a8');R(g,x,by,6,24,10,10,'#1c3f7a');R(g,x,by,9,26,4,3,'#c0392b')},
  plataforma(g,x,by){R(g,x,by,0,0,30,4,'#c9ccd1');R(g,x,by,26,4,4,44,'#6e7580');R(g,x,by,10,4,6,34,'#f2f2f2');R(g,x,by,11,38,4,6,'#d9733a')},
  sohomanufactory(g,x,by){R(g,x,by,0,0,44,16,'#a2563f');R(g,x,by,0,16,44,2,'#7d3f2f');R(g,x,by,14,18,16,6,'#4a4a55');[4,12,20,28,36].forEach(d=>R(g,x,by,d,5,3,6,'#2a3040'))},
  maquina(g,x,by){R(g,x,by,0,0,24,22,'#a2563f');R(g,x,by,0,22,24,2,'#7d3f2f');R(g,x,by,2,24,20,3,'#4a4f58');R(g,x,by,26,0,5,38,'#7d3f2f')},
  hotel(g,x,by){R(g,x,by,0,0,56,18,'#f4f1e8');R(g,x,by,0,18,56,3,'#a83a34');R(g,x,by,10,21,36,4,'#a83a34');R(g,x,by,-4,0,8,32,'#f4f1e8');R(g,x,by,52,0,8,32,'#f4f1e8');R(g,x,by,-4,32,8,4,'#a83a34');R(g,x,by,52,32,8,4,'#a83a34')},
  saladeoro(g,x,by){R(g,x,by,0,0,32,14,'#f4f1e8');R(g,x,by,0,14,32,2,'#a83a34');R(g,x,by,10,4,12,5,'#f2c24b')},
  torrepisa(g,x,by){for(let i=0;i<8;i++)R(g,x,by,i*1.2,i*6,14,6,i%2?'#f1ede2':'#d8d2c0');R(g,x,by,8,48,8,5,'#d8d2c0')},
  duomo(g,x,by){R(g,x,by,0,0,56,16,'#f1ede2');for(let i=0;i<8;i++)R(g,x,by,3+i*7,2,2,12,'#d8d2c0');R(g,x,by,0,16,56,3,'#d8d2c0');dome(g,x,by,20,19,16,'#b5543f')},
  sanmarcos(g,x,by){R(g,x,by,0,0,50,18,'#efe8d6');for(let i=0;i<6;i++)R(g,x,by,3+i*8,0,3,16,'#d4cab0');[4,19,34].forEach(d=>dome(g,x,by,d,18,12,'#4f8f6a'));R(g,x,by,54,0,5,50,'#a8503a');R(g,x,by,53,50,7,4,'#4f8f6a')},
  arsenal(g,x,by){R(g,x,by,0,0,46,14,'#a8503a');R(g,x,by,0,14,46,2,'#d4cab0');R(g,x,by,-2,0,7,28,'#a8503a');R(g,x,by,41,0,7,28,'#a8503a');R(g,x,by,18,0,10,9,'#2a3040')},
  fabrica(g,x,by){R(g,x,by,0,0,52,24,'#9a5440');for(let i=0;i<6;i++)R(g,x,by,4+i*8,6,5,13,'#9ec4d8');R(g,x,by,0,24,52,2,'#6e7580');R(g,x,by,56,0,5,42,'#9a5440')},
  linea(g,x,by){R(g,x,by,0,0,56,4,'#6e7580');for(let i=0;i<4;i++){R(g,x,by,4+i*13,4,9,5,'#22252b');R(g,x,by,6+i*13,9,5,3,'#9ec4d8')}},
  crossness(g,x,by){R(g,x,by,0,0,40,18,'#a8845a');R(g,x,by,0,18,40,3,'#5a5048');R(g,x,by,8,21,24,5,'#5a5048');R(g,x,by,44,0,5,48,'#7d5f40');[4,12,20,28].forEach(d=>R(g,x,by,d,5,3,8,'#2a3040'))},
  embankment(g,x,by){R(g,x,by,0,0,64,10,'#b8b2a0');for(let i=0;i<8;i++)R(g,x,by,2+i*8,10,2,8,'#3a4048');R(g,x,by,0,18,64,2,'#3a4048')},
  teatro(g,x,by){R(g,x,by,0,0,48,22,'#d9a08a');for(let i=0;i<5;i++)R(g,x,by,5+i*9,2,3,18,'#f1e9d8');R(g,x,by,0,22,48,3,'#b87e6a');R(g,x,by,12,25,24,5,'#b87e6a')},
  acueducto(g,x,by){for(let i=0;i<8;i++)R(g,x,by,i*9,0,4,42,'#d9a08a');R(g,x,by,0,42,66,4,'#b87e6a');for(let i=0;i<7;i++)R(g,x,by,5+i*9,12,5,22,'#9aa86a')},
  garage(g,x,by){R(g,x,by,0,0,30,16,'#b08a5a');R(g,x,by,0,16,30,3,'#8a6a40');R(g,x,by,8,19,14,4,'#8a6a40');R(g,x,by,9,0,12,12,'#4a3520')},
  fairchild(g,x,by){R(g,x,by,0,0,48,16,'#f4f1e8');for(let i=0;i<7;i++)R(g,x,by,3+i*6,5,4,8,'#8fc0d8');R(g,x,by,0,16,48,3,'#8a6a40')}
};
