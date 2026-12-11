// Sprites en pixel art dibujados por código (sin imágenes): héroe (tu avatar del perfil), enemigos, trofeo y armas.
// Convención: (X,Y) = centro de los pies. Las coordenadas locales miran hacia +x; `dir` (1 | -1) refleja el sprite.
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
export const shade=(h,k)=>{const c=hx(h).map(v=>Math.max(0,Math.min(255,v*(1+k)|0)));return `rgb(${c})`};
const painter=(g,X,Y,dir,k=1,tint=null)=>(x,y,w,h,c)=>{g.fillStyle=tint||c;
  const L=dir>0?X+x*k:X-(x+w)*k;g.fillRect(Math.round(L),Math.round(Y+y*k),Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)))};
export const shadow=(g,X,Y,w=10)=>{g.fillStyle='rgba(0,0,0,.28)';g.fillRect(Math.round(X-w/2),Math.round(Y-1),w,2);g.fillRect(Math.round(X-w/2+1),Math.round(Y-2),w-2,1)};

// Armas: dibujadas desde la mano. p = progreso del golpe 0..1 (solo cuerpo a cuerpo).
export function weapon(R,W,melee,p=0){
  if(melee){
    if(p<.34){R(5,-21,1,10,W.c);R(4,-24,3,3,W.tip)}                 // arriba
    else if(p<.67){R(5,-11,10,1,W.c);R(14,-13,3,5,W.tip)}           // golpe al frente
    else{R(7,-10,1,10,W.c);R(6,-3,3,3,W.tip)}                       // abajo
  }else{R(4,-10,13,1,W.c);R(17,-11,3,3,W.tip);R(17,-10,4,1,W.tip)}  // lanza/honda al frente
}

// ── Héroe ───────────────────────────────────────────────
// m = datos del avatar (skin, hair, style, glass, shirt, acc, aura). o: {dir,pose,t,fr,flash,atk,melee,W}
// pose: idle | walk | hit | win | atk
export function drawHero(g,X,Y,m,o={}){
  const {dir=1,pose='idle',t=0,fr=0,flash=0,atk=0,melee=true,W=null,air=0}=o,fl=flash>0&&Math.floor(t*18)%2===0,T=fl?'#ff7b7b':null;
  const jy=pose==='win'?-Math.abs(Math.sin(t*7))*6|0:0,bob=pose==='walk'?(fr%2):0,Yb=Y+jy-air;
  const R=painter(g,X,Yb,dir,1,T),Rg=painter(g,X,Y,dir,1,T);
  const skin=m.skin,hair=m.hair,shirt=m.shirt,pants='#2b3f6b',shoe='#2a1e1a',ink='#10222b';
  if(m.aura){const gr=g.createRadialGradient(X,Y-10,2,X,Y-10,22);gr.addColorStop(0,m.aura+'aa');gr.addColorStop(1,m.aura+'00');g.fillStyle=gr;g.fillRect(X-24,Y-34,48,48)}
  shadow(g,X,Y,10+(jy||air>4?-2:0));
  const top=m.style===0?-23:m.style===1?-21:-22;
  if(m.style===2)R(-5,-19+bob,2,9,hair);                                   // pelo largo (detrás)
  // piernas
  const s=pose==='walk'?[-1,0,1,0][fr%4]:0,lift=pose==='walk'?(fr%4===0?1:0):0,lift2=pose==='walk'?(fr%4===2?1:0):0;
  R(-3+s,-5,2,4-lift2,pants);R(1-s,-5,2,4-lift,pants);R(-3+s,-1-lift2,3,1,shoe);R(1-s,-1-lift,3,1,shoe);
  // brazo trasero
  const sw=pose==='walk'?[1,0,-1,0][fr%4]:0;
  if(pose==='win'){R(-6,-17,2,6,shirt);R(-6,-19,2,2,skin)}else R(-6,-10+sw-bob,2,5,shade(shirt,-.2));
  // torso
  R(-4,-11-bob,8,6,shirt);R(2,-11-bob,2,6,shade(shirt,-.18));R(-4,-6-bob,8,1,shade(shirt,-.3));
  // brazo delantero (y arma)
  if(pose==='win'){R(4,-17,2,6,shirt);R(4,-19,2,2,skin)}
  else if(pose==='atk'&&W){R(4,-10-bob,2,3,shirt);R(5,-8-bob,2,2,skin);weapon((x,y,w,h,c)=>R(x,y,w,h,c),W,melee,atk)}
  else{R(4,-10-sw-bob,2,5,shirt);R(4,-6-sw-bob,2,1,skin)}
  // cabeza
  R(-4,-19-bob,8,8,skin);R(-4,-12-bob,8,1,shade(skin,-.12));
  if(pose==='hit'){R(0,-16-bob,2,1,ink);R(2,-17-bob,1,3,ink);R(1,-14,0,0,ink);R(1,-13-bob,2,1,ink)}      // ojos > <
  else{R(0,-16-bob,1,2,ink);R(2,-16-bob,1,2,ink);R(1,-13-bob,2,1,shade(skin,-.35))}
  if(m.glass===1){R(-1,-17-bob,5,2,ink);R(-4,-17-bob,3,1,ink)}
  else if(m.glass===2){R(-1,-17-bob,5,1,ink);R(-1,-15-bob,5,1,ink);R(-1,-17-bob,1,3,ink);R(3,-17-bob,1,3,ink)}
  // pelo
  const yy=top-bob;
  if(m.style===0){R(-5,yy,10,4,hair);R(-6,yy+1,1,2,hair);R(5,yy+1,1,2,hair);R(-4,-19-bob,8,1,hair)}
  else if(m.style===1){R(-4,yy,8,3,hair);R(-4,-18-bob,1,3,hair)}
  else{R(-5,yy,10,3,hair);R(-4,-19-bob,8,1,hair)}
  // accesorios del perfil
  switch(m.acc|0){
    case 1:R(-3,yy-2,7,2,'#ffc800');[-3,0,3].forEach(x=>R(x,yy-4,1,2,'#ffc800'));R(0,yy-1,1,1,'#ff4b4b');break;
    case 2:R(-5,yy,10,3,'#ff4b4b');R(3,yy+2,5,1,'#c93030');break;
    case 3:R(-5,yy-1,10,5,'#c9ced6');R(-1,yy-1,2,5,'#8a929e');R(-5,yy+3,10,1,'#555c66');break;
    case 4:R(-4,yy-3,2,3,'#ff9ae8');R(-3,yy-4,1,1,'#ff9ae8');R(2,yy-3,2,3,'#ff9ae8');R(3,yy-4,1,1,'#ff9ae8');break;
    case 5:R(-4,yy-4,8,1,'#ffe27a');R(-5,yy-3,1,1,'#ffe27a');R(4,yy-3,1,1,'#ffe27a');break;
    case 6:R(-5,yy-1,10,1,'#1cb0f6');R(-6,-18-bob,2,4,'#1cb0f6');R(4,-18-bob,2,4,'#1cb0f6');break;
  }
}

// ── Enemigos ────────────────────────────────────────────
// o: {pal,k,dir(-1 mira a la izquierda),t,state: idle|ask|hit|dead,p,lunge}
export function drawEnemy(g,X,Y,kind,o={}){
  const {pal,k=1,dir=-1,t=0,state='idle',p=0,lunge=0}=o,fl=state==='hit'&&Math.floor(t*20)%2===0,T=fl?'#ffffff':null,ask=state==='ask'||state==='hit';
  const sh=state==='hit'?(Math.floor(t*30)%2?1:-1):0,dy=state==='dead'?p*7*k:0;
  if(state==='dead')g.globalAlpha=Math.max(0,1-p);
  const R=painter(g,X+sh+lunge*dir,Y+dy,dir,k,T);
  const b=Math.sin(t*3)>0?1:0,sc={golem:16,beast:24,bird:12}[kind];
  shadow(g,X,Y,Math.round(sc*k*.7));
  if(kind==='golem'){
    const e=ask?'#ff4b4b':pal.glow;
    R(-5,-3,4,3,pal.dark);R(1,-3,4,3,pal.dark);
    R(-6,-11-b,12,9,pal.body);R(-6,-11-b,12,2,pal.light);R(-2,-9-b,1,3,pal.dark);R(2,-6-b,2,1,pal.dark);R(-5,-4-b,3,1,pal.dark);
    const up=ask?-3:0;R(-8,-10-b+up,2,7,pal.body);R(6,-10-b+up,2,7,pal.body);R(-8,-4-b+up,2,2,pal.dark);R(6,-4-b+up,2,2,pal.dark);
    R(-4,-16-b,8,6,pal.body);R(-4,-16-b,8,1,pal.light);R(-2,-14-b,2,2,e);R(1,-14-b,2,2,e);R(-2,-11-b,5,1,pal.dark);
  }else if(kind==='beast'){
    const open=ask?(Math.sin(t*9)>0?3:2):(Math.sin(t*2)>.7?1:0),leg=Math.sin(t*5)>0?1:0;
    R(-8,-3+leg,3,3-leg,pal.dark);R(-4,-3,3,3,pal.dark);R(2,-3,3,3,pal.dark);R(6,-3+leg,3,3-leg,pal.dark);
    R(-11,-8-b,2,2,pal.dark);                                                  // cola
    R(-9,-9-b,17,7,pal.body);R(-9,-9-b,17,1,shade(pal.body,.15));R(-8,-4-b,15,2,pal.belly);
    R(7,-11-b,9,8,pal.body);R(8,-4-b+open,8,2,pal.dark);R(14,-4-b,1,1,'#fff');R(11,-4-b,1,1,'#fff');R(15,-10-b,2,2,pal.dark);
    R(10,-9-b,2,2,'#fff');R(11,-8-b,1,1,ask?'#ff4b4b':'#111');R(8,-11-b-(pal.ear||2),2,pal.ear||2,pal.dark);R(11,-11-b-(pal.ear||2),2,pal.ear||2,pal.dark);
  }else{ // bird (flota)
    const f=Math.sin(t*10)>0;Y-=0;const H=-12-(Math.sin(t*3)*2|0);
    R(-4,H-6,8,5,pal.body);R(3,H-9,4,4,pal.body);R(7,H-8,3,2,pal.beak);R(5,H-8,1,1,ask?'#ff4b4b':'#fff');R(-7,H-5,3,2,pal.dark);
    if(f){R(-5,H-12,7,4,pal.dark);R(-3,H-13,4,1,pal.dark)}else{R(-5,H-3,7,4,pal.dark);R(-3,H+1,4,1,pal.dark)}
    R(-1,H-1,1,3,pal.beak);R(1,H-1,1,3,pal.beak);
  }
  g.globalAlpha=1;
}
export const enemyBox=(kind,k=1)=>({w:{golem:16,beast:26,bird:14}[kind]*k,h:{golem:17,beast:14,bird:26}[kind]*k});

// Signo de exclamación sobre un enemigo
export function bang(g,x,y,t){if(Math.sin(t*12)<0)return;g.fillStyle='#ffd23f';g.fillRect(x-1,y-8,3,5);g.fillRect(x-1,y-2,3,2);g.fillStyle='#10222b';g.fillRect(x-2,y-9,1,7);g.fillRect(x+2,y-9,1,7)}

// ── Trofeo ──────────────────────────────────────────────
export function drawTrophy(g,X,Y,t,glow=1){
  const R=painter(g,X,Y,1,1),b=Math.sin(t*3)*1.2|0;
  shadow(g,X,Y,12);
  if(glow){const gr=g.createRadialGradient(X,Y-12,1,X,Y-12,20);gr.addColorStop(0,'rgba(255,230,120,.75)');gr.addColorStop(1,'rgba(255,230,120,0)');g.fillStyle=gr;g.fillRect(X-22,Y-34,44,44)}
  R(-4,-4,8,3,'#a8740f');R(-3,-4,6,1,'#c69a00');R(-1,-8,2,4,'#c69a00');
  R(-5,-15+b,10,7,'#ffc800');R(-5,-15+b,10,1,'#fff3a0');R(2,-14+b,3,6,'#e0a800');R(-3,-13+b,1,4,'#fff3a0');
  R(-8,-14+b,3,1,'#ffc800');R(-8,-14+b,1,4,'#ffc800');R(-8,-11+b,3,1,'#ffc800');R(5,-14+b,3,1,'#ffc800');R(7,-14+b,1,4,'#ffc800');R(5,-11+b,3,1,'#ffc800');
  if(Math.sin(t*6)>0){R(-1,-20+b,1,3,'#fff');R(-2,-19+b,3,1,'#fff')}
}

// ── Proyectiles ─────────────────────────────────────────
export function drawShot(g,x,y,c,t,spin=true){g.fillStyle=c;g.fillRect(Math.round(x-2),Math.round(y-2),4,4);g.fillStyle='#ffffffaa';g.fillRect(Math.round(x-1),Math.round(y-1),1,1);if(spin&&Math.sin(t*20)>0){g.fillStyle=c;g.fillRect(Math.round(x-3),Math.round(y-1),1,2)}}
