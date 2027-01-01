// Registro de tipos de ejercicio. Para añadir uno nuevo: { render(e,box,api), ok(e,valor) }.
// api.set(valor, listo=true) guarda la respuesta y habilita "Comprobar"; api.submit() comprueba.
import {tone} from '../../core/audio.js';
import {gradeExercise} from '../../services/validate.js';
import {codeType} from './code.js';
import {renderExerciseWidget,renderSlideGraph} from '../../wasm/client-logic.js';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};

export const types={
  code:codeType,
  mc:{
    render(e,box,api){
      box.innerHTML=renderExerciseWidget({
        kind:'mc',options:e.o.map((text,k)=>({text,translated:!!e._i18n?.o?.[k]}))
      });
      box.querySelectorAll('.opt').forEach((b,k)=>b.onclick=()=>{
        box.querySelectorAll('.opt').forEach(x=>x.classList.remove('sel'));
        b.classList.add('sel');api.set(k)
      });
    },
    ok:(e,v)=>gradeExercise(e,v)},
  type:{
    render(e,box,api){
      box.innerHTML=renderExerciseWidget({kind:'type',placeholder:e.ph});
      const n=box.querySelector('input');
      n.oninput=()=>api.set(n.value,!!n.value.trim());n.onkeydown=ev=>{if(ev.key==='Enter')api.submit()}
    },   // sin autoenfoque: hay que hacer clic para escribir (así una tecla de movimiento sostenida no se teclea)
    ok:(e,v)=>gradeExercise(e,v)},
  order:{
    render(e,box,api){
      box.innerHTML=renderExerciseWidget({kind:'order'});
      const sl=box.querySelector('.slot'),pl=box.querySelector('.chips'),deck=e.deck||[2,0,3,1];let v=[];
      const dr=()=>{
        sl.replaceChildren(...v.map(k=>{const c=el('button','chip',e.s[k]);if(e._i18n?.s?.[k])c.dataset.noTranslate='true';c.onclick=()=>{v=v.filter(x=>x!==k);dr()};return c}));
        pl.replaceChildren(...deck.map(k=>{const c=el('button','chip',e.s[k]);if(e._i18n?.s?.[k])c.dataset.noTranslate='true';c.disabled=v.includes(k);c.onclick=()=>{v.push(k);dr()};return c}));
        api.set(v,v.length===e.s.length)};
      dr()},
    ok:(e,v)=>gradeExercise(e,v)},
  slide:{
    render(e,box,api){
      box.innerHTML=renderExerciseWidget({kind:'slide'});
      const sv=box.querySelector('svg'),sl=box.querySelector('input'),rx=box.querySelector('.rx'),rm=box.querySelector('.rm');
      const dr=x0=>{const m=2*x0;sv.innerHTML=renderSlideGraph({x:x0});
        rx.textContent=String(x0).replace('-','−');rm.textContent=String(m).replace('-','−')};
      sl.oninput=ev=>{const v=+ev.target.value;dr(v);api.set(v);tone(300+v*60,0,.04,'triangle',.05)};
      dr(-2);api.set(-2)},
    ok:(e,v)=>gradeExercise(e,v)}
};
