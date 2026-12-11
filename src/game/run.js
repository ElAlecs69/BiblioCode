// Modo aventura de una lección: tu personaje avanza en horizontal por el paisaje de la unidad.
// Cada enemigo te cierra el paso y hace una pregunta: si aciertas se desvanece y sigues; si fallas te golpea (−1 ❤️) y no pasas.
// Al final hay un trofeo y tu personaje celebra. La lógica de XP/vidas vive en lesson.js (ctl); aquí solo está el juego.
import {sfx,tone} from '../core/audio.js';
import {confetti,floatText} from '../ui/effects.js';
import {makeScene,W,H,LANE} from './scene.js';
import {drawHero,drawEnemy,drawTrophy,bang} from './sprites.js';
import {buildStage,panel} from './ui.js';
import {Fx,input,loop,timers,clamp} from './kit.js';
import {music} from '../core/music.js';

export function mountRun(root,ctl){
  const ui=buildStage(root,{unit:ctl.unit}),g=ui.cv.getContext('2d');g.imageSmoothingEnabled=false;
  const sc=makeScene(ctl.world,ctl.sights),th=sc.th,hm=ctl.me,fx=new Fx(),pn=panel(ui.pn),tm=timers(),n=ctl.n;
  const GAP=150,STOP=36,en=Array.from({length:n},(_,i)=>({x:210+i*GAP,def:th.enemies[i%th.enemies.length],st:'idle',p:0,lunge:0,lt:-9}));
  const trophyX=210+(n-1)*GAP+140;
  const hero={x:26,dir:1,fr:0,ft:0,pose:'idle',until:0,t0:0,flash:0,atk:0,jz:0,jv:0};
  let idx=0,mode='walk',cam=0,red=0,t=0,moved=false,won=0;
  const inp=input(ui.root,{canvas:ui.cv,onAct:a=>{if(a==='jump')jump()}});
  ui.ctl.innerHTML='<button class="wk" data-k="l" aria-label="Retroceder">◀</button><button class="wk go" data-k="r" aria-label="Avanzar">AVANZAR ▶</button><button class="wk" data-a="jump" aria-label="Saltar">SALTAR ⤒</button>';inp.bind(ui.ctl);
  ui.lives(ctl.hp());ui.prog(0);ui.hint('Mantén ▶ (o la flecha →) para avanzar y pulsa ESPACIO para saltar. Cada enemigo te hará una pregunta.');

  // salto del héroe (Espacio o botón): arco corto
  function jump(){if(hero.jz>0||mode==='win')return;hero.jv=92;hero.jz=.01;tone(380,0,.07,'triangle',.07);tone(520,.05,.07,'triangle',.05)}
  const setPose=(p,d)=>{hero.pose=p;hero.t0=t;hero.until=t+d};
  const startAsk=()=>{mode='ask';en[idx].st='ask';ctl.focus(idx);tone(330,0,.08,'square',.06);tone(440,.08,.1,'square',.06);show()};
  const show=()=>{const e=en[idx];pn.ask(ctl.ex[idx],{name:e.def.name+' · '+(idx+1)+'/'+n,color:th.sun==='#fff3c4'?'#ffb347':'#ffd23f',onSubmit:submit,onSkip:skip})};
  function submit(val){
    const res=ctl.grade(idx,val);if(!res)return;const e=en[idx];
    if(res.good){
      mode='good';setPose('atk',.45);
      tm.at(.28,()=>{e.st='hit';fx.burst(e.x-8,LANE-10,14,['#fff',e.def.pal.body,e.def.pal.dark],55,40);tone(220,0,.08,'square',.1)});
      tm.at(.6,()=>{e.st='dead';e.p=0;fx.burst(e.x,LANE-12,26,[e.def.pal.body,e.def.pal.light||e.def.pal.belly||'#fff','#ffd23f'],45,60)});
      tm.at(.7,()=>{floatText('+'+res.g+' XP',ui.cv);
        pn.feedback({good:1,title:'+'+res.g+' XP'+(res.bonus?' · Combo ×'+res.combo:''),text:res.why,btn:'Seguir ▶',onNext:next})});
    }else{
      mode='bad';e.lt=t;setPose('hit',.7);hero.flash=.7;red=.5;ui.shake();fx.burst(hero.x,LANE-12,12,['#ff4b4b','#fff'],50,40);
      hero.x-=14;ui.lives(res.hp);
      tm.at(.55,()=>pn.feedback({good:0,title:res.hp?'¡Auch! −1 ❤️':'Sin vidas',
        text:res.hp?(res.hint||'Revisa los datos y prueba un paso distinto; la pista no revela el resultado.'):'Practica para recuperarlas y vuelve a intentarlo.',
        btn:res.hp?'Reintentar':'Salir',onNext:res.hp?retry:()=>ctl.dead()}));
    }
  }
  // Saltar: la pregunta se cambia por otra al azar (de la misma unidad); el enemigo no te deja pasar hasta que aciertes una.
  const skip=()=>{if(mode!=='ask')return;ctl.skip(idx);tone(300,0,.06,'triangle',.06);tone(450,.06,.08,'triangle',.06);floatText('Otra pregunta',ui.cv);show()};
  const retry=()=>{ctl.retry();mode='ask';en[idx].st='ask';show()};
  const next=()=>{idx++;ctl.advance(idx);ui.prog(idx/n);mode='walk';pn.hide()};
  const startWin=()=>{mode='win';won=t;hero.pose='win';ui.hint('');pn.hide();sfx.win();confetti();fx.burst(hero.x,LANE-30,40,['#ffc800','#fff3a0','#58cc02','#1cb0f6','#ff4b4b'],70,70);
    ui.banner('¡Trofeo conseguido!','Lección completada',2000);tm.at(2.1,()=>ctl.win())};

  function update(dt){
    tm.tick(t);fx.step(dt);if(hero.jz>0){hero.jv-=260*dt;hero.jz+=hero.jv*dt;if(hero.jz<=0){hero.jz=0;hero.jv=0;fx.burst(hero.x,LANE-1,5,['#e8d9b0','#fff'],18,8)}}
    hero.flash=Math.max(0,hero.flash-dt);red=Math.max(0,red-dt*1.6);
    if(hero.until&&t>=hero.until){hero.until=0;hero.pose='idle'}
    if(hero.pose==='atk')hero.atk=clamp((t-hero.t0)/.45,0,1);
    const e=en[idx];
    if(mode==='walk'){
      const v=inp.s.r-inp.s.l;
      if(v){hero.dir=v>0?1:-1;hero.x=Math.max(14,hero.x+v*58*dt);hero.ft+=dt*9;hero.fr=Math.floor(hero.ft)%4;if(!hero.until)hero.pose='walk';if(!moved){moved=true;ui.hint('')}}
      else if(!hero.until)hero.pose='idle';
      if(e&&hero.x>=e.x-STOP){hero.x=e.x-STOP;hero.dir=1;startAsk()}
      else if(!e&&hero.x>=trophyX-8){hero.x=trophyX-8;startWin()}
    }else if(mode==='ask'||mode==='bad'||mode==='good'){
      hero.dir=1;if(e&&hero.x<e.x-STOP)hero.x=Math.min(e.x-STOP,hero.x+90*dt);
    }
    en.forEach(x=>{if(x.st==='dead'&&x.p<1)x.p+=dt/.7;x.lunge=(t-x.lt<.5)?Math.sin((t-x.lt)/.5*Math.PI)*13:0});
    cam+=(clamp(hero.x-70,0,trophyX+60-W)-cam)*Math.min(1,dt*8);
  }
  function draw(){
    const c=Math.round(cam);sc.draw(g,c,t);
    const s=x=>x-c;
    if(mode!=='win')drawTrophy(g,s(trophyX),LANE,t);
    en.forEach(e=>{if(e.st==='dead'&&e.p>=1)return;const x=s(e.x);if(x<-50||x>W+50)return;
      drawEnemy(g,x,LANE,e.def.kind,{pal:e.def.pal,t,state:e.st==='idle'?'idle':e.st,p:e.p,lunge:e.lunge});
      if(e.st==='ask')bang(g,x,LANE-(e.def.kind==='bird'?30:24),t)});
    drawHero(g,s(hero.x),LANE,hm,{air:Math.round(hero.jz),dir:hero.dir,pose:hero.pose,t,fr:hero.fr,flash:hero.flash,atk:hero.atk,melee:true,W:th.weapons.melee});
    if(mode==='win')drawTrophy(g,s(hero.x),LANE-30-Math.abs(Math.sin((t-won)*5))*3,t);
    fx.draw(g,c);
    if(red>0){g.fillStyle=`rgba(255,40,40,${red*.5})`;g.fillRect(0,0,W,H)}
    ui.ctl.classList.toggle('hide',mode!=='walk');
  }
  const stop=loop((dt,tt)=>{t=tt;update(dt);draw()},ctl.paused);
  draw();music.play('calm');
  return {destroy(){stop();inp.destroy();tm.clear();music.play('calm')}};
}
