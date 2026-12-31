// Registro de tipos de ejercicio. Para añadir uno nuevo: { render(e,box,api), ok(e,valor) }.
// api.set(valor, listo=true) guarda la respuesta y habilita "Comprobar"; api.submit() comprueba.
import {tone} from '../../core/audio.js';
import {gradeExercise} from '../../services/validate.js';
import {codeType} from './code.js';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!=null)n.textContent=x;return n};

export const types={
  code:codeType,
  mc:{
    render(e,box,api){e.o.forEach((o,k)=>{const b=el('button','opt',o);if(e._i18n?.o?.[k])b.dataset.noTranslate='true';b.onclick=()=>{box.querySelectorAll('.opt').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');api.set(k)};box.appendChild(b)})},
    ok:(e,v)=>gradeExercise(e,v)},
  type:{
    render(e,box,api){const n=el('input','inp');n.placeholder='Clic para escribir · '+e.ph;n.autocomplete='off';n.setAttribute('aria-label','Tu respuesta');
      n.oninput=()=>api.set(n.value,!!n.value.trim());n.onkeydown=ev=>{if(ev.key==='Enter')api.submit()};box.appendChild(n)},   // sin autoenfoque: hay que hacer clic para escribir (así una tecla de movimiento sostenida no se teclea)
    ok:(e,v)=>gradeExercise(e,v)},
  order:{
    render(e,box,api){const sl=el('div','slot'),pl=el('div','chips'),deck=e.deck||[2,0,3,1];let v=[];
      const dr=()=>{
        sl.replaceChildren(...v.map(k=>{const c=el('button','chip',e.s[k]);if(e._i18n?.s?.[k])c.dataset.noTranslate='true';c.onclick=()=>{v=v.filter(x=>x!==k);dr()};return c}));
        pl.replaceChildren(...deck.map(k=>{const c=el('button','chip',e.s[k]);if(e._i18n?.s?.[k])c.dataset.noTranslate='true';c.disabled=v.includes(k);c.onclick=()=>{v.push(k);dr()};return c}));
        api.set(v,v.length===e.s.length)};
      box.append(sl,pl);dr()},
    ok:(e,v)=>gradeExercise(e,v)},
  slide:{
    render(e,box,api){
      box.insertAdjacentHTML('beforeend','<svg viewBox="0 0 320 200" width="100%" role="img" aria-label="Gráfica de x al cuadrado con recta tangente" style="overflow:hidden;background:var(--card);border-radius:16px"></svg><input type="range" min="-3" max="3" step="0.25" value="-2" aria-label="Posición x"><div class="rd"><span>x = <span class="rx"></span></span><span>pendiente = <span class="rm"></span></span></div>');
      const sv=box.querySelector('svg'),sl=box.querySelector('input'),rx=box.querySelector('.rx'),rm=box.querySelector('.rm');
      const X=x=>10+(x+3)/6*300,Y=y=>190-y/9*180;
      const dr=x0=>{const m=2*x0,t=x=>x0*x0+m*(x-x0);let d='';for(let x=-3;x<=3.001;x+=.1)d+=(d?'L':'M')+X(x).toFixed(1)+' '+Y(x*x).toFixed(1);
        sv.innerHTML='<path d="M10 '+Y(0)+'H310M'+X(0)+' 5V195" stroke="var(--line)" stroke-width="2"/><path d="'+d+'" fill="none" stroke="var(--b)" stroke-width="4"/><line x1="'+X(x0-1.6)+'" y1="'+Y(t(x0-1.6))+'" x2="'+X(x0+1.6)+'" y2="'+Y(t(x0+1.6))+'" stroke="var(--r)" stroke-width="3" stroke-linecap="round"/><circle cx="'+X(x0)+'" cy="'+Y(x0*x0)+'" r="8" fill="var(--y)"/>';
        rx.textContent=String(x0).replace('-','−');rm.textContent=String(m).replace('-','−')};
      sl.oninput=ev=>{const v=+ev.target.value;dr(v);api.set(v);tone(300+v*60,0,.04,'triangle',.05)};
      dr(-2);api.set(-2)},
    ok:(e,v)=>gradeExercise(e,v)}
};
