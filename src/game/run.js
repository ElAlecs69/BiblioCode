// Modo aventura de una lección: tu personaje avanza en horizontal por el paisaje de la unidad.
// Cada enemigo te cierra el paso y hace una pregunta: si aciertas se desvanece y sigues; si fallas te golpea (−1 ❤️) y no pasas.
// Al final hay un trofeo y tu personaje celebra. La lógica de XP/vidas vive en lesson.js (ctl); aquí solo está el juego.
import {sfx,tone} from '../core/audio.js';
import {confetti,floatText} from '../ui/effects.js';
import {makeScene,W,H,LANE} from './scene.js';
import {drawHero,drawEnemy,drawTrophy,bang} from './sprites.js';
import {buildStage,panel} from './ui.js';
import {Fx,input,loop,timers} from './kit.js';
import {music} from '../core/music.js';
import {advanceRunState,renderGameControls,resolveRunAnswer} from '../wasm/client-logic.js';

export function mountRun(root,ctl){
  const ui=buildStage(root,{unit:ctl.unit}),g=ui.cv.getContext('2d');g.imageSmoothingEnabled=false;
  const sc=makeScene(ctl.world,ctl.sights),th=sc.th,hm=ctl.me,fx=new Fx(),pn=panel(ui.pn),tm=timers(),n=ctl.n;
  const GAP=150,STOP=36,en=Array.from({length:n},(_,i)=>({x:210+i*GAP,def:th.enemies[i%th.enemies.length],st:'idle',p:0,lunge:0,lt:-9}));
  const trophyX=210+(n-1)*GAP+140;
  const hero={x:26,dir:1,fr:0,ft:0,pose:'idle',until:0,t0:0,flash:0,atk:0,jz:0,jv:0};
  let idx=0,mode='walk',cam=0,red=0,t=0,moved=false,won=0;
  let jumpRequested=false;
  const inp=input(ui.root,{canvas:ui.cv,onAct:a=>{if(a==='jump')jumpRequested=true}});
  ui.ctl.innerHTML=renderGameControls({kind:'run'});inp.bind(ui.ctl);
  ui.lives(ctl.hp());ui.prog(0);ui.hint('Mantén ▶ (o la flecha →) para avanzar y pulsa ESPACIO para saltar. Cada enemigo te hará una pregunta.');

  const setPose=(p,d)=>{hero.pose=p;hero.t0=t;hero.until=t+d};
  const startAsk=()=>{mode='ask';en[idx].st='ask';ctl.focus(idx);tone(330,0,.08,'square',.06);tone(440,.08,.1,'square',.06);show()};
  const show=()=>{const e=en[idx];pn.ask(ctl.ex[idx],{name:e.def.name+' · '+(idx+1)+'/'+n,color:th.sun==='#fff3c4'?'#ffb347':'#ffd23f',onSubmit:submit,onSkip:skip})};
  function submit(val){
    const res=ctl.grade(idx,val);if(!res)return;const e=en[idx];
    const transition=resolveRunAnswer({
      hero,enemies:en.map(({x,st,p,lunge,lt,hitAt,deadAt})=>({x,st,p,lunge,lt,hitAt,deadAt})),
      idx,t,good:!!res.good,red
    });
    if(!transition.accepted)return;
    Object.assign(hero,transition.hero);
    transition.enemies.forEach((state,index)=>Object.assign(en[index],state));
    mode=transition.mode;red=transition.red;
    if(res.good){
      tm.at(.7,()=>{floatText('+'+res.g+' XP',ui.cv);
        pn.feedback({good:1,title:'+'+res.g+' XP'+(res.bonus?' · Combo ×'+res.combo:''),text:res.why,btn:'Seguir ▶',onNext:next})});
    }else{
      ui.shake();fx.burst(hero.x,LANE-12,12,['#ff4b4b','#fff'],50,40);ui.lives(res.hp);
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
    tm.tick(t);fx.step(dt);
    const transition=advanceRunState({
      hero,
      enemies:en.map(({x,st,p,lunge,lt,hitAt,deadAt})=>({x,st,p,lunge,lt,hitAt,deadAt})),
      idx,mode,cam,red,moved,t,dt,
      left:inp.s.l,right:inp.s.r,jump:jumpRequested,
      trophyX,width:W,stop:STOP
    });
    jumpRequested=false;
    if(transition.jumped){tone(380,0,.07,'triangle',.07);tone(520,.05,.07,'triangle',.05)}
    Object.assign(hero,transition.hero);
    transition.enemies.forEach((state,index)=>Object.assign(en[index],state));
    mode=transition.mode;cam=transition.cam;red=transition.red;moved=transition.moved;
    if(transition.landed)fx.burst(hero.x,LANE-1,5,['#e8d9b0','#fff'],18,8);
    for(const i of transition.enemyHit||[]){const e=en[i];fx.burst(e.x-8,LANE-10,14,['#fff',e.def.pal.body,e.def.pal.dark],55,40);tone(220,0,.08,'square',.1)}
    for(const i of transition.enemyDead||[]){const e=en[i];fx.burst(e.x,LANE-12,26,[e.def.pal.body,e.def.pal.light||e.def.pal.belly||'#fff','#ffd23f'],45,60)}
    if(transition.justMoved)ui.hint('');
    if(transition.ask)startAsk();
    else if(transition.win)startWin();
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
