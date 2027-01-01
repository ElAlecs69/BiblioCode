// Interfaz del modo aventura. Los enunciados y controles de cada ejercicio se
// traducen explícitamente antes de mostrarse; el observador DOM queda como respaldo.
import {types} from '../features/exercises/types.js';
import {MAX_HP,infinite} from '../core/store.js';
import {W,H} from './scene.js';
import {translateTexts} from '../i18n/i18n.js';
import {translateExerciseContent} from '../i18n/lesson-content.js';
import {
  renderGameFeedbackPanel,renderGameQuestionPanel,renderGameStage
} from '../wasm/client-logic.js';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};
export const hearts=n=>'❤️'.repeat(Math.max(0,n))+'🖤'.repeat(Math.max(0,MAX_HP-n));

export function buildStage(root,{boss=false,unit}={}){
  root.className=boss?'boss':'';root.style.setProperty('--unit',unit?.color||'#ff9600');root.style.setProperty('--unit-d',unit?.dark||'#cc7800');
  root.innerHTML=renderGameStage({boss,width:W,height:H});
  const q=s=>root.querySelector(s),rst=q('.rst');
  return {root,cv:q('canvas'),rst,pn:q('.rpn'),ctl:q('.rctl'),bar:q('.prog i'),hp:q('.rhp'),
    hint:t=>{q('.rhint').textContent=t||'';q('.rhint').classList.toggle('hide',!t)},
    prog:f=>{q('.prog i').style.width=Math.round(f*100)+'%'},
    lives:n=>{q('.rhp').textContent='';q('.rhp').title=infinite()?'Pase Élite: vidas ilimitadas':'';q('.rhp').append(infinite()?'♾️ ÉLITE':hearts(n))},
    shake:()=>{rst.classList.remove('shake');void rst.offsetWidth;rst.classList.add('shake');setTimeout(()=>rst.classList.remove('shake'),420)},
    banner:(t,sub,ms=1800)=>{const b=q('.rbanner');b.replaceChildren(el('b',null,t),el('small',null,sub||''));b.classList.remove('hide');b.style.animation='none';void b.offsetWidth;b.style.animation='';setTimeout(()=>b.classList.add('hide'),ms)},
    boss:(name,f)=>{const b=q('.bhud');if(!b)return;b.firstChild.textContent=name;b.querySelector('i').style.width=Math.max(0,f*100)+'%'}};
}

// Panel de pregunta: primero localiza de forma explícita el enunciado, opciones,
// instrucciones y explicación. Así una lección no depende solo del MutationObserver.
// Si el traductor tarda, la pregunta se muestra en español y el observador la traduce en cuanto la caché la tenga.
const soft=(promise,ms,fallback)=>Promise.race([promise,new Promise(resolve=>setTimeout(()=>resolve(fallback),ms))]);
export function panel(box){
  let renderToken=0;
  const api={
    ask(e,{name,color='#ff9600',btn='Responder',onSubmit,onSkip,boss=false}={}){
      const token=++renderToken;
      box.className='rpn loading';box.style.setProperty('--c',color);box.replaceChildren(el('div','rloading','…'));
      (async()=>{
        const [exercise,labels]=await Promise.all([
          soft(translateExerciseContent(e).catch(()=>e),5000,e),
          translateTexts([name,btn,'Saltar pregunta ⤼','Cambia esta pregunta por otra al azar','Preparando la pregunta…'])
            .catch(()=>[name,btn,'Saltar pregunta ⤼','Cambia esta pregunta por otra al azar','Preparando la pregunta…'])
        ]);
        if(token!==renderToken||!box.isConnected)return;
        box.className='rpn';
        box.innerHTML=renderGameQuestionPanel({
          challenge:exercise.challengeLabel||'',challengeKind:exercise.challengeKind||'',
          challengeTranslated:Boolean(exercise._i18n?.challengeLabel),
          name:labels[0]||name,nameTranslated:labels[0]!==name,
          question:exercise.q,questionTranslated:Boolean(exercise._i18n?.q),
          button:labels[1]||btn,buttonTranslated:labels[1]!==btn,
          showSkip:Boolean(onSkip),skipLabel:labels[2]||'Saltar pregunta ⤼',
          skipTitle:labels[3]||'Cambia esta pregunta por otra al azar',
          skipTranslated:labels[2]!=='Saltar pregunta ⤼'||labels[3]!=='Cambia esta pregunta por otra al azar'
        });
        const body=box.querySelector('.rbox'),go=box.querySelector('.rgo');
        if(onSkip)box.querySelector('.rskip').onclick=event=>{event.currentTarget.disabled=true;onSkip()};
        const fire=()=>{if(fired||go.disabled)return;fired=true;go.disabled=true;onSubmit(val)};
        let val=null,fired=false;
        const mc=exercise.t==='mc';go.classList.toggle('hide',mc);
        types[exercise.t].render(exercise,body,{set(v,ready=true){val=v;go.disabled=!ready;if(mc&&ready)fire()},submit:fire});
        go.onclick=fire;box.scrollIntoView?.({block:'nearest',behavior:'smooth'});
      })();
    },
    feedback({good,title,text,btn,onNext,delay=450}){
      const token=++renderToken;
      (async()=>{
        const labels=await soft(translateTexts([title,text||'',btn]).catch(()=>[title,text||'',btn]),6000,[title,text||'',btn]);
        if(token!==renderToken||!box.isConnected)return;
        box.className='rpn';
        box.innerHTML=renderGameFeedbackPanel({
          good,title:labels[0]||title,titleTranslated:labels[0]!==title,
          text:labels[1]||text||'',textTranslated:labels[1]!== (text||''),
          button:labels[2]||btn,buttonTranslated:labels[2]!==btn
        });
        const go=box.querySelector('.rfb button');go.onclick=()=>{go.disabled=true;onNext()};
        setTimeout(()=>{if(go.isConnected){go.disabled=false;go.focus({preventScroll:true})}},delay);box.scrollIntoView?.({block:'nearest',behavior:'smooth'});
      })();
    },
    hide(){renderToken++;box.className='rpn hide';box.replaceChildren()}
  };
  return api;
}
