// Utilidades compartidas del modo aventura: partículas, entrada (teclado + botones táctiles) y bucle de juego.
export class Fx{
  constructor(){this.a=[]}
  burst(x,y,n,cols,sp=40,up=30){for(let i=0;i<n;i++)this.a.push({x,y,vx:(Math.random()-.5)*sp*2,vy:-Math.random()*up-8,l:.5+Math.random()*.6,c:cols[i%cols.length],s:Math.random()<.3?2:1})}
  step(dt){this.a=this.a.filter(p=>(p.l-=dt)>0);this.a.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=130*dt})}
  draw(g,cam=0){this.a.forEach(p=>{g.fillStyle=p.c;g.fillRect(Math.round(p.x-cam),Math.round(p.y),p.s,p.s)})}
}
const typing=e=>/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||'');
// Estado de teclas: l r u d. Botones táctiles: elementos con data-k="l|r|u|d". onAct(nombre) para atacar / cambiar de arma.
export function input(root,{onAct,canvas,skip}={}){
  const s={l:0,r:0,u:0,d:0},map={ArrowLeft:'l',a:'l',A:'l',ArrowRight:'r',d:'r',D:'r',ArrowUp:'u',w:'u',W:'u',ArrowDown:'d',s:'d',S:'d'};
  const act={' ':'jump',j:'atk',J:'atk',k:'atk',K:'atk','1':'w1','2':'w2',q:'swap',Q:'swap'};
  const kd=e=>{if(typing(e)||e.ctrlKey||e.metaKey||e.altKey)return;const m=map[e.key],a=act[e.key];
    if(m){s[m]=1;e.preventDefault()}else if(a){if(!e.repeat)onAct?.(a);e.preventDefault()}};
  const ku=e=>{if(e.key===' '&&!typing(e)&&!e.ctrlKey&&!e.metaKey&&!e.altKey)e.preventDefault();const m=map[e.key];if(m)s[m]=0};
  const blur=()=>{s.l=s.r=s.u=s.d=0};
  addEventListener('keydown',kd);addEventListener('keyup',ku);addEventListener('blur',blur);
  const hold=(b,k)=>{const on=e=>{e.preventDefault();s[k]=1;b.classList.add('on')},off=()=>{s[k]=0;b.classList.remove('on')};
    b.addEventListener('pointerdown',on);['pointerup','pointerleave','pointercancel'].forEach(ev=>b.addEventListener(ev,off))};
  const bind=el=>{el.querySelectorAll('[data-k]').forEach(b=>hold(b,b.dataset.k));el.querySelectorAll('[data-a]').forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();onAct?.(b.dataset.a)}))};
  bind(root);
  if(canvas){const set=e=>{const r=canvas.getBoundingClientRect(),right=(e.clientX-r.left)>r.width/2;s.r=right?1:0;s.l=right?0:1};
    canvas.addEventListener('pointerdown',e=>{if(canvas.dataset.touch==='off'||skip?.(e))return;set(e);canvas.setPointerCapture?.(e.pointerId)});
    ['pointerup','pointercancel'].forEach(ev=>canvas.addEventListener(ev,()=>{s.l=s.r=0}))}
  return {s,bind,destroy(){removeEventListener('keydown',kd);removeEventListener('keyup',ku);removeEventListener('blur',blur)}};
}
// Bucle con dt acotado y pausa (p. ej. mientras está abierto el aviso de salir).
export function loop(fn,paused=()=>false){
  let raf,last=performance.now(),t=0,on=true;
  const f=now=>{if(!on)return;raf=requestAnimationFrame(f);const dt=Math.min(.05,(now-last)/1000);last=now;if(paused())return;t+=dt;fn(dt,t)};
  raf=requestAnimationFrame(f);return()=>{on=false;cancelAnimationFrame(raf)};
}
// Temporizador por tiempo de juego (se detiene con la pausa).
export const timers=()=>{let q=[],now=0;return{at(sec,fn){q.push({t:now+sec,fn})},tick(t){now=t;const d=q.filter(x=>x.t<=t);q=q.filter(x=>x.t>t);d.forEach(x=>x.fn())},clear(){q=[]}}};
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
