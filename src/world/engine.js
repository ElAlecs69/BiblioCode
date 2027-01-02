import {paintTiles,available,tileCoordinates} from './tiles.js';
// Mundo isométrico continuo. Se dibuja la franja visible más un margen vertical
// amplio para que el desplazamiento con la rueda no revele zonas aún sin pintar.
// Los hitos y zonas se preparan al cambiar el tamaño.
import {rnd,mix,sm,box} from './iso.js';
import {BIOMES} from './biomes.js';
import {bindTalk,closeTalk} from './talk.js';
import {findSecret} from './secrets.js';
import {FACTS} from '../game/facts.js';

const S=4,FPS=30,live=new Set();
const reducedMotion=matchMedia('(prefers-reduced-motion:reduce)').matches;
let raf=0,last=0;
function wake(){if(!reducedMotion&&live.size&&!raf)raf=requestAnimationFrame(loop)}
function loop(now){
  raf=0;
  if(now-last>=1000/FPS){
    last=now;
    live.forEach(w=>{
      if(!w.cv.isConnected){w.cleanup();return}
      w.draw(now/1000);
    });
  }
  wake();
}

export function mountWorld(cv,units,getMarks){
  const g=cv.getContext('2d');
  const bs=units.map(u=>BIOMES[u.world]);
  const hits=[];
  let W=0,H=0,marks=[0,1],landmarkMap=new Map(),rowData=[];
  let scrollRaf=0,disposed=false;

  const zone=p=>{
    let j=0;
    for(let i=1;i<marks.length;i++)if(p>marks[i]-.1)j=i;
    return j?{a:j-1,b:j,w:sm(marks[j]-.1,marks[j]+.08,p)}:{a:0,b:0,w:1};
  };
  const wt=(i,p)=>{
    const z=zone(p);
    return (z.b===i?z.w:0)+(z.a===i&&z.a!==z.b?1-z.w:0);
  };
  function rebuild(){
    marks=getMarks?.()||[0,1];
    if(!marks.length)marks=[0,1];
    landmarkMap=new Map();
    units.forEach((u,i)=>{
      const start=marks[i]??0,end=marks[i+1]??1;
      (bs[i].landmarks||[]).forEach(l=>{
        const d=Math.round((start+(end-start)*l.at)*H/4);
        let k=Math.round(l.side*Math.min(W/2-22,100)/8)+(l.dk||0);
        if((k+d)&1)k++;
        landmarkMap.set(`${d},${k}`,{l,i});
      });
    });
    // La zona y la luz dependen solo de la fila vertical, no del tiempo ni de k.
    rowData=Array.from({length:(H>>2)+4},(_,d)=>{
      const sy=d*4+3,z=zone(sy/H);
      return {z,m:mix(bs[z.a].amb,bs[z.b].amb,z.w)};
    });
  }
  function draw(t){
    if(disposed||!W||!H)return;
    const rect=cv.getBoundingClientRect();
    if(rect.bottom<=0||rect.top>=innerHeight)return;
    // Precarga 75% de una pantalla (mínimo 560 px) antes y después del viewport.
    // Así el scroll normal y los saltos de rueda permanecen dentro de una zona ya
    // rasterizada, sin mostrar rectángulos oscuros entre fotogramas.
    const marginPx=Math.max(560,Math.ceil(innerHeight*.75));
    const y0=Math.max(0,Math.floor((-rect.top-marginPx)/S));
    const y1=Math.min(H,Math.ceil((innerHeight-rect.top+marginPx)/S));
    if(y1<=y0)return;
    const d0=Math.max(0,(Math.floor(y0/4)-1)|0);
    const d1=Math.min((H>>2)+3,Math.ceil(y1/4)+1);
    hits.length=0;
    g.save();
    g.beginPath();g.rect(0,y0,W,y1-y0);g.clip();
    g.fillStyle='#10161c';g.fillRect(0,y0,W,y1-y0);
    const ox=W>>1;
    // Rust calcula la cuadrícula visible en un buffer lineal compacto; JS conserva biomas y canvas.
    const wasmReady=available(),coordinates=wasmReady?tileCoordinates(W,d0,d1):null;
    const fast=!!coordinates,ground=[],later=[];
    const drawTile=(d,k,sx,sy,gx,gy,z,m)=>{
      const B=bs[rnd(gx*3.1,gy*5.7)<z.w?z.b:z.a];
      const R=B.region&&B.region(gx,gy,(sx-ox)/(W/2),d,t);
      const NL=B.lanes?.length||0;
      const lane=!R&&NL&&rnd(gx,99)<(B.laneP??.16);
      const L=lane?B.lanes[NL>1&&rnd(gx,98)<.5?1:0]:null;
      const an=R?R.anim:L&&L.anim;
      const pal=R?R.pal:L?L.pal:(B.field&&rnd((gx>>2)+11,(gy>>2)+5)<.28?B.field:B.ground);
      const c=pal[an?(Math.sin(t*2+gx*1.3+gy*.7)>.4?1:0):gx&1];
      if(fast)ground.push(sx,sy-y0,c[0]*m[0]|0,c[1]*m[1]|0,c[2]*m[2]|0);else box(g,sx,sy,8,3,c,m);
      const top=()=>{
        if(L){
          const q=(((t*L.sp*(rnd(gx,5)<.5?-1:1)+rnd(gx,7)*8)%8)+8)%8,fl=Math.floor(q),fr=q-fl;
          if((((gy-fl)%8)+8)%8===0)L.obj(g,sx-8*fr|0,sy+4*fr|0,m);
        }
        const lm=landmarkMap.get(`${d},${k}`);
        if(lm){
          bs[lm.i].draw(g,lm.l.kind,sx,sy,m,t);
          const tk=lm.l.talk||(lm.l.bld&&(lm.l.tk??=FACTS[lm.l.fact||lm.l.kind]||lm.l.info));
          if(tk){
            hits.push({x:sx,y:sy,l:lm.l,tk});
            const mk=lm.l.mk||27;
            g.fillStyle=Math.sin(t*5)>0?'#ffd23f':'#fff';
            g.fillRect(sx-1,sy-mk,3,3);g.fillRect(sx,sy-mk+4,1,3);
          }
        }else if(!lane&&!R&&Math.abs(sx-ox)>46){
          const kind=B.scatter(rnd(gx*7.7,gy*1.3+3));
          if(kind)B.draw(g,kind,sx,sy,m,t);
        }
      };
      if(fast)later.push(top);else top();
    };
    if(coordinates){
      for(let i=0;i<coordinates.length;i+=6){
        const d=coordinates[i],k=coordinates[i+1],sx=coordinates[i+2],sy=coordinates[i+3],
          gx=coordinates[i+4],gy=coordinates[i+5],{z,m}=rowData[d]||rowData[rowData.length-1];
        drawTile(d,k,sx,sy,gx,gy,z,m);
      }
    }else{
      const kmax=(W>>4)+2;
      for(let d=d0;d<=d1;d++){
        const sy=d*4+3,{z,m}=rowData[d]||rowData[rowData.length-1];
        for(let k=-kmax;k<=kmax;k++){
          if((k+d)&1)continue;
          const sx=ox+k*8;
          if(sx<-10||sx>W+10)continue;
          const gx=(d+k)/2,gy=(d-k)/2;
          drawTile(d,k,sx,sy,gx,gy,z,m);
        }
      }
    }
    if(fast){paintTiles(g,ground,W,y0,y1-y0);later.forEach(f=>f())}
    bs.forEach((b,i)=>b.fx&&b.fx(g,W,H,t,y=>wt(i,y/H)));
    g.restore();
  }

  const w={cv,draw,cleanup:null};
  const unbindTalk=bindTalk(cv,hits,()=>[W,H],findSecret);
  const resizeObserver=new ResizeObserver(()=>{
    const nw=Math.max(1,Math.ceil(cv.clientWidth/S));
    const nh=Math.max(1,Math.ceil(cv.clientHeight/S));
    if(nw!==W||nh!==H){
      W=nw;H=nh;cv.width=W;cv.height=H;rebuild();
    }
    draw(0);
  });
  resizeObserver.observe(cv);
  const intersectionObserver=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting&&!reducedMotion){live.add(w);wake()}
    else live.delete(w);
    if(entry.isIntersecting&&reducedMotion)draw(0);
  });
  intersectionObserver.observe(cv);
  const onScroll=()=>{
    if(scrollRaf)return;
    // El scroll puede adelantar el siguiente fotograma, pero comparte el límite
    // global de 30 FPS para no duplicar trabajo ni empeorar el rendimiento.
    scrollRaf=requestAnimationFrame(now=>{
      scrollRaf=0;
      if(reducedMotion){draw(0);return}
      if(now-last>=1000/FPS){last=now;draw(now/1000)}
    });
  };
  addEventListener('scroll',onScroll,{passive:true});

  w.cleanup=()=>{
    if(disposed)return;
    disposed=true;live.delete(w);
    resizeObserver.disconnect();intersectionObserver.disconnect();
    removeEventListener('scroll',onScroll);
    if(scrollRaf)cancelAnimationFrame(scrollRaf);
    unbindTalk();closeTalk(cv.parentElement);
  };
  return w.cleanup;
}
