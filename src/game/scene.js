// Escenario del modo aventura: cielo, horizonte lejano, suelo isométrico (tiles 2:1 del bioma) y objetos del paisaje.
// Sin DOM: recibe un contexto 2D de 192×108. El desplazamiento es horizontal (cam en píxeles enteros).
import {box,rnd} from '../world/iso.js';
import {BIOMES} from '../world/biomes.js';
import {themeOf} from './themes.js';
import {drawSight} from './sights.js';
export const W=192,H=108,HOR=50,LANE=90;   // LANE = y de los pies del héroe en el camino
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t|0);
const disc=(g,cx,cy,r)=>{for(let y=-r;y<=r;y++){const w=Math.round(Math.sqrt(r*r-y*y));g.fillRect(cx-w,cy+y,2*w+1,1)}};

export function makeScene(world,sights){
  const th=themeOf(world),SG=sights?.length?sights:(themeOf(world).sights||[]),B=BIOMES[world]||BIOMES.ishango,m=B.amb,s0=hx(th.sky[0]),s1=hx(th.sky[1]);
  // objetos del paisaje que el bioma sabe dibujar (los de scatter + edificios sin diálogo)
  const kinds=[];for(let r=0;r<1;r+=.01){const k=B.scatter(r);if(k)kinds.push(k)}
  const big=(B.landmarks||[]).filter(l=>(!l.talk||l.bld)&&!['table','fire','desk'].includes(l.kind)).map(l=>l.kind);
  const lane=B.lanes?.[0]?.pal||B.field,far=th.far;
  const ridge=(g,c,par,cam,amp,fq,base)=>{g.fillStyle=c;for(let x=0;x<W;x++){const u=x+cam*par;
    const h=base+Math.abs(Math.sin(u*fq))*amp+Math.sin(u*fq*2.7+1)*amp*.25|0;g.fillRect(x,HOR-h,1,h+1)}};
  const back=(g,cam,t)=>{
    for(let y=0;y<HOR+8;y++){g.fillStyle=`rgb(${lerp(s0,s1,y/(HOR+8))})`;g.fillRect(0,y,W,1)}
    g.fillStyle=th.sun;disc(g,150,17,7);
    if(far.kind==='mount'){ridge(g,far.c2,.08,cam,15,.03,5);ridge(g,far.c,.18,cam,12,.05,3)}
    else if(far.kind==='dunes'){ridge(g,far.c2,.08,cam,8,.02,3);
      if(far.zig){const o=-((cam*.12)%260);for(let i=0;i<2;i++){const x=o+i*260+60;g.fillStyle='#a98a5c';g.fillRect(x,HOR-16,36,16);g.fillRect(x+5,HOR-24,26,8);g.fillRect(x+11,HOR-31,14,7);g.fillRect(x+15,HOR-35,6,4)}}
      ridge(g,far.c,.18,cam,6,.03,2)}
    else if(far.kind==='hills'){ridge(g,far.c2,.08,cam,12,.025,4);ridge(g,far.c,.2,cam,9,.045,2)}
    else{ // roofs: siluetas de edificios y torres
      const cw=16,o=-((cam*.15)%cw),i0=Math.floor(cam*.15/cw);
      for(let i=0;i<W/cw+2;i++){const n=i0+i,h=10+rnd(n,3)*22|0,x=o+i*cw;g.fillStyle=far.c2;g.fillRect(x,HOR-h,cw-2,h);g.fillRect(x+2,HOR-h-3,cw-6,3);
        if(rnd(n,9)<.3){g.fillRect(x+4,HOR-h-12,3,12);g.fillRect(x+10,HOR-h-12,3,12)}}
      ridge(g,far.c,.3,cam,5,.04,2)}
    if(th.lake){g.fillStyle=th.lake;g.fillRect(0,HOR-4,W,6);for(let i=0;i<9;i++){g.fillStyle='#ffffff77';g.fillRect((i*23+t*7+cam*.3)%W|0,HOR-3+i%3,6,1)}}
  };
  // edificios y estructuras históricas del lugar: media distancia, se desplazan más despacio que el camino
  const monuments=(g,cam)=>{const P=118,par=.28,c=cam*par,n=SG.length;if(!n)return;
    for(let i=Math.floor((c-70)/P);i<=Math.floor((c+W+10)/P);i++){const x=i*P+28+(rnd(i,7)*26|0)-c;drawSight(g,SG[((i%n)+n)%n],x,HOR+3)}};
  const ground=(g,cam)=>{
    const k0=Math.floor(cam/8)-2,k1=k0+(W>>3)+5;
    for(let d=(HOR>>2);d<=(H>>2)+3;d++){const sy=d*4+3,onLane=sy>LANE-6&&sy<LANE+9;
      for(let k=k0;k<=k1;k++){if((k+d)&1)continue;const gx=(d+k)/2,gy=(d-k)/2;
        const pal=onLane?lane:(B.field&&rnd((gx>>2)+11,(gy>>2)+5)<.28?B.field:B.ground);
        box(g,k*8-cam,sy,8,3,pal[(gx&1)],m)}}
  };
  const props=(g,cam,t)=>{
    const SP=36,i0=Math.floor((cam-50)/SP),i1=Math.floor((cam+W+50)/SP);
    for(let i=i0;i<=i1;i++){
      const wx=i*SP+(rnd(i,1)*20|0)-cam,row=[57,63,69,75][rnd(i,2)*4|0];
      let kind;if(big.length&&rnd(i,3)<.1)kind=big[rnd(i,5)*big.length|0];else if(rnd(i,6)<.7)kind=kinds[rnd(i,4)*kinds.length|0];
      if(kind)B.draw(g,kind,wx,row,m,t)}
  };
  return {th,B,m,draw(g,cam,t){cam=Math.round(cam);back(g,cam,t);monuments(g,cam);ground(g,cam);props(g,cam,t)}};
}
