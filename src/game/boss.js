// Jefe final de unidad: arena de movimiento libre. Atacas con dos armas (a distancia y cuerpo a cuerpo).
// Cada 20 % de vida que pierde, el jefe se detiene y te hace una pregunta ABIERTA (respuesta escrita):
// aciertas → golpe extra al jefe; fallas → pierdes una vida y repites la pregunta. Al vencerlo cae un trofeo.
import {sfx,tone} from '../core/audio.js';
import {confetti,floatText} from '../ui/effects.js';
import {makeScene,W,H,LANE} from './scene.js';
import {drawHero,drawEnemy,drawTrophy,drawShot,bang,enemyBox,shadow} from './sprites.js';
import {buildStage,panel} from './ui.js';
import {Fx,input,loop,timers,clamp} from './kit.js';
import {music} from '../core/music.js';

const BOSS_HURTS_HERO=true;   // los golpes del jefe quitan una vida (además de empujar y aturdir)
const DMG={melee:7,ranged:4,bonus:5};
const CD={melee:.45,ranged:.55};
const TOP=64,BOT=102,XMIN=12,XMAX=W-12;

export function mountBoss(root,ctl){
  const ui=buildStage(root,{boss:true,unit:ctl.unit}),g=ui.cv.getContext('2d');g.imageSmoothingEnabled=false;ui.cv.dataset.touch='off';
  const sc=makeScene(ctl.world,ctl.sights),th=sc.th,B={...sc.th.boss,...(ctl.boss||{})},hm=ctl.me,fx=new Fx(),pn=panel(ui.pn),tm=timers(),n=ctl.n;
  const bb=enemyBox(B.kind,B.k),TH=Array.from({length:n},(_,i)=>100-(i+1)*100/(n+1));   // 4 preguntas → 80, 60, 40, 20
  const boss={x:W-52,y:LANE-4,hp:100,st:'move',until:0,flash:0,dir:-1,q:0,shots:[],lunge:0,vx:0,vy:0,p:0};
  const hero={x:34,y:LANE,dir:1,fr:0,ft:0,pose:'idle',until:0,t0:0,flash:0,atk:0,inv:0,kx:0,cd:0,hit:false,jz:0,jv:0};
  let weapon='melee',mode='intro',t=0,red=0,trophy=null,won=0;
  const W_=()=>th.weapons[weapon];
  ui.lives(ctl.hp());ui.prog(0);ui.boss(B.name,1);
  const act=a=>{if(a==='swap')setWeapon(weapon==='melee'?'ranged':'melee');else if(a==='w1')setWeapon('melee');else if(a==='w2')setWeapon('ranged');else if(a==='atk')attack();else if(a==='jump')jump()};
  function jump(){if(hero.jz>0||mode==='win'||mode==='dying')return;hero.jv=92;hero.jz=.01;tone(380,0,.07,'triangle',.07)}
  const inp=input(ui.root,{onAct:act});
  // Clic izquierdo del ratón = atacar (mantenerlo pulsado repite el ataque). Si el clic es sobre un edificio con ❗ se abre la curiosidad y no se ataca.
  let held=false;
  const mdown=e=>{if(e.pointerType!=='mouse'||e.button!==0||sg.hit(e))return;held=true;attack()},mup=()=>{held=false};
  ui.cv.addEventListener('pointerdown',mdown);addEventListener('pointerup',mup);addEventListener('blur',mup);
  ui.ctl.innerHTML=`<div class="dpad" aria-label="Mover"><button data-k="u" aria-label="Arriba">▲</button><button data-k="l" aria-label="Izquierda">◀</button><button data-k="d" aria-label="Abajo">▼</button><button data-k="r" aria-label="Derecha">▶</button></div>
<div class="acts"><button class="wb" data-a="w1"><b>1</b>${th.weapons.melee.name}</button><button class="wb" data-a="w2"><b>2</b>${th.weapons.ranged.name}</button><button class="wb" data-a="jump"><b>␣</b>Saltar</button><button class="atkb" data-a="atk">ATACAR</button></div>`;
  inp.bind(ui.ctl);
  const wbs=[...ui.ctl.querySelectorAll('.wb')];
  const setWeapon=w=>{weapon=w;wbs[0].classList.toggle('sel',w==='melee');wbs[1].classList.toggle('sel',w==='ranged')};setWeapon('melee');
  ui.hint('Muévete con las flechas / WASD, salta con ESPACIO y ataca con clic izquierdo, J o K (o el botón). Esc pausa el juego. Saltar esquiva sus golpes bajos.');
  ui.banner(B.title,B.name,2200);tm.at(2.2,()=>{mode='fight';boss.st='move';boss.until=t+1.2});

  const setPose=(p,d)=>{hero.pose=p;hero.t0=t;hero.until=t+d};
  const bossBox=()=>({x0:boss.x-bb.w/2,x1:boss.x+bb.w/2});
  function hurt(d,x,y){boss.hp=Math.max(0,boss.hp-d);boss.flash=.14;fx.burst(x,y,8,['#fff','#ffd23f',B.pal.body],45,35);tone(180+Math.random()*60,0,.07,'square',.09);
    ui.boss(B.name,boss.hp/100);ui.prog(1-boss.hp/100);
    const nt=TH[boss.q];
    if(nt!==undefined&&boss.hp<=nt){boss.hp=nt;ui.boss(B.name,boss.hp/100);askQ()}
    else if(boss.hp<=0)die()}
  function attack(){
    if(mode!=='fight'||hero.cd>t)return;
    if(weapon==='melee'){hero.cd=t+CD.melee;setPose('atk',.3);hero.hit=false}
    else{hero.cd=t+CD.ranged;setPose('atk',.22);tone(520,0,.06,'triangle',.07);
      hero.shots=hero.shots||[];hero.shots.push({x:hero.x+hero.dir*16,y:hero.y-10,vx:hero.dir*170,ly:hero.y})}
  }
  function askQ(){
    mode='ask';boss.st='roar';boss.until=t+9;boss.shots=[];hero.shots=[];ui.hint('');tone(110,0,.4,'sawtooth',.12);ui.shake();
    ctl.focus(boss.q);show();
  }
  const show=()=>pn.ask(ctl.ex[boss.q],{name:B.name+' · pregunta '+(boss.q+1)+'/'+n,color:'#ff6b6b',btn:'Responder ⚔',onSubmit:submit,boss:true,onSkip:()=>{ctl.skip(boss.q);tone(300,0,.06,'triangle',.06);tone(450,.06,.08,'triangle',.06);floatText('Otra pregunta',ui.cv);show()}});
  function submit(val){
    const res=ctl.grade(boss.q,val);if(!res)return;
    if(res.good){
      mode='special';setPose('atk',.5);ui.shake();
      tm.at(.25,()=>{fx.burst(boss.x,boss.y-bb.h/2,34,['#fff','#ffd23f','#ff9600'],85,70);red=0;boss.flash=.4;tone(660,0,.12,'square',.1);tone(880,.08,.2,'square',.1);
        boss.hp=Math.max(0,boss.hp-DMG.bonus);ui.boss(B.name,boss.hp/100);ui.prog(1-boss.hp/100)});
      tm.at(.8,()=>{floatText('−'+DMG.bonus+'%',ui.cv);
        pn.feedback({good:1,title:'¡Golpe certero! +'+res.g+' XP',text:res.why,btn:'¡A pelear! ▶',onNext:resume})});
    }else{
      setPose('hit',.7);hero.flash=.7;red=.5;ui.shake();ui.lives(res.hp);fx.burst(hero.x,hero.y-12,12,['#ff4b4b','#fff'],50,40);
      tm.at(.55,()=>pn.feedback({good:0,title:res.hp?'¡El jefe te golpea! −1 ❤️':'Sin vidas',
        text:res.hp?(res.hint||'Revisa el concepto implicado y prueba un paso distinto; la pista no revela el resultado.'):'Practica para recuperarlas y vuelve a intentarlo.',
        btn:res.hp?'Reintentar':'Salir',onNext:res.hp?()=>{ctl.retry();show()}:()=>ctl.dead()}));
    }
  }
  function resume(){boss.q++;pn.hide();mode='fight';boss.st='move';boss.until=t+1.4;if(boss.hp<=0)die()}
  function die(){mode='dying';boss.st='dying';boss.p=0;pn.hide();ui.hint('');sfx.ach();ui.shake();
    for(let i=0;i<4;i++)tm.at(i*.35,()=>fx.burst(boss.x+(Math.random()-.5)*bb.w,boss.y-Math.random()*bb.h,22,['#fff',B.pal.body,B.pal.dark,'#ffd23f'],80,70));
    tm.at(1.6,()=>{mode='loot';trophy={x:W/2,y:-10,vy:0,land:Math.round(LANE-6)};ui.hint('¡Recoge el trofeo!');ui.banner('¡Jefe derrotado!','Recoge tu trofeo',1800)})}
  function win(){mode='win';won=t;hero.pose='win';trophy=null;ui.hint('');sfx.win();confetti();fx.burst(hero.x,hero.y-30,40,['#ffc800','#fff3a0','#58cc02','#1cb0f6','#ff4b4b'],70,70);tm.at(2.1,()=>ctl.win())}

  function bossAI(dt){
    const bx=bossBox();
    boss.flash=Math.max(0,boss.flash-dt);boss.lunge=Math.max(0,boss.lunge-dt*40);
    if(boss.st==='move'){
      const tx=clamp(hero.x+70,40,XMAX-bb.w/2+6),ty=clamp(hero.y,TOP+6,BOT-2);
      boss.x+=Math.sign(tx-boss.x)*Math.min(Math.abs(tx-boss.x),26*dt);boss.y+=Math.sign(ty-boss.y)*Math.min(Math.abs(ty-boss.y),22*dt);boss.dir=hero.x<boss.x?-1:1;
      if(t>=boss.until){const far=Math.abs(hero.x-boss.x)>58;boss.st=(far||Math.random()<.45)?'aim':'tele';boss.until=t+(boss.st==='aim'?.8:.75);
        boss.tx=hero.x;boss.ty=hero.y}}
    else if(boss.st==='aim'){if(t>=boss.until){boss.st='shoot';boss.k=0;boss.until=t+.18}}
    else if(boss.st==='shoot'){if(t>=boss.until){{const d=hero.x<boss.x?-1:1,sx=boss.x+d*bb.w/2,sy=boss.y-bb.h*.4,tt=Math.max(.25,Math.abs(hero.x-sx)/86);boss.shots.push({x:sx,y:sy,vx:d*86,vy:((hero.y-11)-sy)/tt})}boss.until=t+.28;if(++boss.k>=3){boss.st='rest';boss.until=t+.9}}}
    else if(boss.st==='tele'){if(t>=boss.until){boss.st='dash';boss.until=t+.5}}
    else if(boss.st==='dash'){boss.x+=Math.sign(boss.tx-boss.x)*Math.min(Math.abs(boss.tx-boss.x),150*dt);boss.y+=Math.sign(boss.ty-boss.y)*Math.min(Math.abs(boss.ty-boss.y),90*dt);
      if(t>=boss.until){boss.st='rest';boss.until=t+.9}
      if(Math.abs(hero.x-boss.x)<bb.w/2+9&&Math.abs(hero.y-boss.y)<15&&hero.jz<7)stun(hero.x<boss.x?-1:1)}
    else if(boss.st==='rest'){if(t>=boss.until){boss.st='move';boss.until=t+1.3+Math.random()*.9}}
    boss.x=clamp(boss.x,40,XMAX);boss.y=clamp(boss.y,TOP+6,BOT);
    boss.shots=boss.shots.filter(s=>{s.x+=s.vx*dt;s.y+=s.vy*dt;
      if(hero.inv<=0&&Math.abs(s.x-hero.x)<6&&Math.abs(s.y-(hero.y-11))<10&&hero.jz<7){stun(Math.sign(s.vx)||-1);return false}return s.x>-6&&s.x<W+6});
  }
  function stun(d){if(hero.inv>0||mode!=='fight')return;hero.inv=1.1;hero.kx=d*-1*26;hero.flash=.6;setPose('hit',.5);red=.35;ui.shake();fx.burst(hero.x,hero.y-12,10,['#ff4b4b','#fff'],45,35);tone(150,0,.15,'sawtooth',.1);
    if(BOSS_HURTS_HERO){const r=ctl.hurt();if(r!=null){ui.lives(r);floatText('−1 ❤️',ui.cv);if(!r){mode='dead';pn.hide();tm.at(.7,()=>ctl.dead())}}}}

  function update(dt){
    tm.tick(t);fx.step(dt);if(hero.jz>0){hero.jv-=260*dt;hero.jz+=hero.jv*dt;if(hero.jz<=0){hero.jz=0;hero.jv=0}}
    hero.flash=Math.max(0,hero.flash-dt);hero.inv=Math.max(0,hero.inv-dt);red=Math.max(0,red-dt*1.6);
    if(hero.until&&t>=hero.until){hero.until=0;hero.pose='idle'}
    if(hero.pose==='atk')hero.atk=clamp((t-hero.t0)/(weapon==='melee'?.3:.22),0,1);
    const can=mode==='fight'||mode==='loot';
    if(can){
      const vx=inp.s.r-inp.s.l,vy=inp.s.d-inp.s.u,sp=(hero.pose==='atk'?36:54);
      if(vx||vy){hero.x=clamp(hero.x+vx*sp*dt*(vy?.8:1),XMIN,XMAX);hero.y=clamp(hero.y+vy*sp*.7*dt*(vx?.8:1),TOP,BOT);if(vx)hero.dir=vx>0?1:-1;
        hero.ft+=dt*9;hero.fr=Math.floor(hero.ft)%4;if(!hero.until)hero.pose='walk';if(ui.rst.querySelector('.rhint').textContent)ui.hint('')}
      else if(!hero.until)hero.pose='idle';
    }
    if(mode==='fight'||mode==='ask'||mode==='special'){const bx=bossBox();if(Math.abs(hero.y-boss.y)<8&&hero.x>bx.x0-4&&hero.x<bx.x1+4)hero.x=clamp(hero.x<boss.x?bx.x0-4:bx.x1+4,XMIN,XMAX)}   // el jefe es sólido
    if(hero.kx){const s=Math.sign(hero.kx)*Math.min(Math.abs(hero.kx),90*dt);hero.x=clamp(hero.x+s,XMIN,XMAX);hero.kx-=s}
    // golpe cuerpo a cuerpo (en la parte media de la animación)
    if(held&&mode==='fight')attack();
    if(mode==='fight'&&weapon==='melee'&&hero.pose==='atk'&&!hero.hit&&hero.atk>.4){hero.hit=true;
      const bx=bossBox(),fx0=hero.x+hero.dir*3,fx1=hero.x+hero.dir*22,l=Math.min(fx0,fx1),r=Math.max(fx0,fx1);
      if(r>bx.x0&&l<bx.x1&&Math.abs(hero.y-boss.y)<15&&boss.st!=='dying')hurt(DMG.melee,hero.x+hero.dir*18,hero.y-14)}
    // disparos del héroe
    (hero.shots||[]).forEach(s=>s.x+=s.vx*dt);
    if(mode==='fight'||mode==='ask')hero.shots=(hero.shots||[]).filter(s=>{const bx=bossBox();
      if(mode==='fight'&&s.x>bx.x0&&s.x<bx.x1&&Math.abs(s.ly-boss.y)<15){hurt(DMG.ranged,s.x,s.y);return false}return s.x>-6&&s.x<W+6});
    if(mode==='fight')bossAI(dt);
    if(mode==='ask'||mode==='special')boss.dir=hero.x<boss.x?-1:1;
    if(mode==='dying')boss.p=Math.min(1,boss.p+dt/1.6);
    if(trophy&&mode==='loot'){trophy.vy+=140*dt;trophy.y=Math.min(trophy.land,trophy.y+trophy.vy*dt);if(trophy.y>=trophy.land)trophy.vy=0;
      if(Math.abs(hero.x-trophy.x)<12&&Math.abs(hero.y-trophy.land)<14)win()}
  }
  function draw(){
    sc.draw(g,90,t);
    // profundidad: se dibuja de atrás hacia delante según la y de los pies
    const items=[];
    if(mode!=='dying'||boss.p<1)items.push({y:boss.y,f:()=>{
      const st=boss.st==='dying'?'dead':(boss.flash>0?'hit':(boss.st==='roar'||boss.st==='tele'||boss.st==='aim'||boss.st==='dash'?'ask':'idle'));
      const wob=boss.st==='dying'?Math.sin(t*50)*2:0;
      drawEnemy(g,boss.x+wob,boss.y,B.kind,{pal:B.pal,k:B.k,t,state:st,p:boss.p*0.999,dir:boss.dir||-1,lunge:0});
      if(boss.st==='tele'&&Math.sin(t*16)>0){g.fillStyle='#ff4b4b88';g.fillRect(Math.round(boss.tx-6),Math.round(boss.ty-1),12,2)}
      if(boss.st==='roar')bang(g,Math.round(boss.x),Math.round(boss.y-bb.h-4),t)}});
    items.push({y:hero.y,f:()=>{if(hero.inv>0&&Math.floor(t*14)%2&&hero.pose!=='hit')g.globalAlpha=.45;
      drawHero(g,Math.round(hero.x),Math.round(hero.y),hm,{air:Math.round(hero.jz),dir:hero.dir,pose:hero.pose,t,fr:hero.fr,flash:hero.flash,atk:hero.atk,melee:weapon==='melee',W:W_()});g.globalAlpha=1}});
    if(trophy&&mode==='loot')items.push({y:trophy.land,f:()=>drawTrophy(g,trophy.x,Math.round(trophy.y),t)});
    items.sort((a,b)=>a.y-b.y).forEach(i=>i.f());
    if(mode==='win')drawTrophy(g,Math.round(hero.x),Math.round(hero.y-30-Math.abs(Math.sin((t-won)*5))*3),t);
    (hero.shots||[]).forEach(s=>drawShot(g,s.x,s.y,th.weapons.ranged.tip,t));
    boss.shots.forEach(s=>drawShot(g,s.x,s.y,B.shot,t));
    fx.draw(g,0);
    if(red>0){g.fillStyle=`rgba(255,40,40,${red*.5})`;g.fillRect(0,0,W,H)}
    ui.ctl.classList.toggle('hide',mode==='ask'||mode==='special'||mode==='dead');
  }
  const stop=loop((dt,tt)=>{t=tt;update(dt);draw()},ctl.paused);
  draw();music.play('boss');
  return {destroy(){stop();inp.destroy();tm.clear();music.play('calm');ui.cv.removeEventListener('pointerdown',mdown);removeEventListener('pointerup',mup);removeEventListener('blur',mup)}};
}
