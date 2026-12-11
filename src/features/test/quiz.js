// Pantalla de prueba: preguntas una a una (mismos tipos que las lecciones), con el toro. No gasta vidas ni da EXP.
// next(log) → {e,tag}|null: siguiente ejercicio según lo respondido (log = [{e,tag,ok}]); null = terminar.
// onEnd(log,finish): decide el resultado y llama a finish({mood,title,text,btn,onClose}).
import {types} from '../exercises/types.js';
import {bullSvg} from '../../ui/mascot.js';
import {sfx} from '../../core/audio.js';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};
export function runQuiz({title,total,next,onEnd,onCancel}){
  const root=document.createElement('div');root.id='quiz';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');document.body.appendChild(root);document.body.classList.add('testing');document.getElementById('tutor')?.classList.remove('open');   // en las pruebas no hay tutor IA
  const log=[],close=()=>{root.remove();document.body.classList.remove('testing');document.removeEventListener('keydown',key)},key=e=>{if(e.key==='Escape'){close();onCancel?.()}};document.addEventListener('keydown',key);
  const finish=({mood='talk',title:t,text,btn='Continuar',onClose})=>{
    root.innerHTML=`<div class="qzend"><div class="qzbl">${bullSvg(mood,170,155)}</div><h1></h1><p class="mu"></p><button class="big"></button></div>`;
    root.querySelector('h1').textContent=t;root.querySelector('p').textContent=text||'';const b=root.querySelector('button');b.textContent=btn;b.focus();
    b.onclick=()=>{close();onClose?.()};};
  const ask=()=>{
    const n=next(log);if(!n)return onEnd(log,finish);
    const e=n.e,t=types[e.t];let val=null,fired=false;
    root.innerHTML=`<div class="qzt"><button class="x" aria-label="Salir de la prueba">✕</button><div class="prog"><i style="width:${total?Math.round(log.length/total*100):0}%"></i></div></div>
      <div class="qzm"><div class="qzb">${bullSvg('talk',74,68)}</div><div class="qzs"></div></div><div class="qzname"></div><div class="rbox qzbody"></div><div class="qzbar"><button class="big" disabled>COMPROBAR</button></div>`;
    root.querySelector('.qzs').textContent=e.q;root.querySelector('.qzname').textContent=title;
    root.querySelector('.x').onclick=()=>{close();onCancel?.()};
    const go=root.querySelector('.qzbar button'),body=root.querySelector('.qzbody');
    const check=()=>{if(fired||go.disabled)return;fired=true;const ok=!!t.ok(e,val);log.push({e,tag:n.tag,ok});ok?sfx.ok():sfx.no();
      const bar=root.querySelector('.qzbar');bar.className='qzbar '+(ok?'ok':'no');
      bar.innerHTML=`<div class="qzfb"><b>${ok?'¡Correcto!':'Incorrecto'}</b><p></p></div><button class="big">CONTINUAR</button>`;
      bar.querySelector('p').textContent=(ok?'':(e.why||''));const nb=bar.querySelector('button');nb.focus();nb.onclick=ask};
    t.render(e,body,{set(v,ready=true){val=v;go.disabled=!ready},submit:check});go.onclick=check;
  };
  ask();return {close};
}
