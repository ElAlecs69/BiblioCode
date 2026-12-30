// Estructuras históricas de los paisajes nuevos para el modo aventura (misma convención que sights.js).
const R=(g,x,by,dx,dy,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x+dx),Math.round(by-dy-h),w,h)};
const dome=(g,x,by,dx,dy,w,c)=>{for(let i=0;i<w/2;i++)R(g,x,by,dx+i,dy+i,w-2*i,1,c)};
export const SIGHTS_EXT={
  munster(g,x,by){R(g,x,by,0,0,30,16,'#b4584a');R(g,x,by,0,0,30,2,'#8f3f35');[2,22].forEach(d=>{R(g,x,by,d,16,6,26,'#b4584a');for(let i=0;i<6;i++)R(g,x,by,d+i/2,42+i,6-i,1,'#8f3f35')});R(g,x,by,13,0,4,8,'#2a3040')},
  rathaus(g,x,by){R(g,x,by,0,0,36,14,'#b4584a');R(g,x,by,0,14,36,2,'#8f3f35');R(g,x,by,10,16,16,6,'#8f3f35');[3,10,17,24,30].forEach(d=>R(g,x,by,d,5,3,5,'#2a3040'));R(g,x,by,16,22,4,4,'#f2c24b')},
  faro(g,x,by){R(g,x,by,0,0,16,12,'#efe8d6');R(g,x,by,3,12,10,18,'#d9d0ba');R(g,x,by,5,30,6,10,'#efe8d6');R(g,x,by,6,40,4,3,'#ffb347')},
  biblioteca(g,x,by){R(g,x,by,0,0,40,10,'#d9d0ba');for(let i=0;i<8;i++)R(g,x,by,2+i*5,10,2,12,'#efe8d6');R(g,x,by,0,22,40,3,'#efe8d6');dome(g,x,by,12,25,16,'#3b6ea8')},
  sabiduria(g,x,by){R(g,x,by,0,0,34,14,'#cdb07a');R(g,x,by,0,14,34,2,'#b49458');dome(g,x,by,9,16,16,'#3f86a8');[4,12,20,28].forEach(d=>R(g,x,by,d,4,3,6,'#4a3320'))},
  mezquita(g,x,by){R(g,x,by,0,0,30,12,'#cdb07a');dome(g,x,by,6,12,18,'#3f86a8');R(g,x,by,32,0,5,34,'#cdb07a');R(g,x,by,31,34,7,3,'#d9b84a')},
  observatorio(g,x,by){R(g,x,by,0,0,36,14,'#c9c0a8');dome(g,x,by,10,14,16,'#6e6e7d');[4,12,22,30].forEach(d=>R(g,x,by,d,4,3,6,'#3a4a5c'))},
  aula(g,x,by){R(g,x,by,0,0,44,12,'#ebe2c8');for(let i=0;i<6;i++)R(g,x,by,4+i*7,0,3,12,'#c9c0a8');R(g,x,by,0,12,44,2,'#6a4a52');R(g,x,by,8,14,28,4,'#6a4a52')},
  portroyal(g,x,by){R(g,x,by,0,0,34,14,'#d0c6ae');R(g,x,by,0,14,34,2,'#5f6a7a');R(g,x,by,8,16,18,5,'#5f6a7a');R(g,x,by,15,0,4,8,'#3a3a4a')},
  instituto(g,x,by){R(g,x,by,0,0,44,13,'#d6cdb6');for(let i=0;i<6;i++)R(g,x,by,4+i*7,0,2,13,'#b8ae94');dome(g,x,by,14,13,16,'#5a7a8a')}
};
