// Animación de score: el toro sobre una plataforma y el número que sube (como en Duolingo). Se usa al final de una lección,
// al determinar el nivel inicial y al saltar con una prueba. `sc` = {name,badge,from,to,lvl,up,title?}
import {bullSvg} from '../../ui/mascot.js';
import {levelOf} from './score.js';
import {sfx} from '../../core/audio.js';
import {confetti} from '../../ui/effects.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
export const scoreScene=sc=>{const a=levelOf(sc.from),b=levelOf(sc.to);return `<div class="scs-wrap" data-sc='${JSON.stringify({f:sc.from,t:sc.to})}'>
  <div class="scp"><div class="scbull">${bullSvg(sc.to>sc.from?'happy':'talk',150,138)}</div><svg class="scpl" viewBox="0 0 200 60" width="230" height="69" aria-hidden="true"><rect x="14" y="26" width="172" height="20" fill="#1899d6"/><ellipse cx="100" cy="46" rx="86" ry="13" fill="#1899d6"/><ellipse cx="100" cy="26" rx="86" ry="13" fill="#1cb0f6"/></svg></div>
  <div class="scn"><span class="crs">${sc.badge}</span><b data-n>${sc.from}</b></div>
  <h1>${esc(sc.title||(sc.to>sc.from?'¡Aumentaste tu score de '+sc.name+'!':'Tu score de '+sc.name))}</h1>
  <p class="mu">${sc.up||b.lvl>a.lvl?`<b class="y">¡Nivel ${b.lvl}!</b> `:`Nivel ${b.lvl} · `}faltan ${b.need-b.into} para el siguiente.</p>
  <div class="bar scbar"><i data-b style="width:${a.pct}%"></i></div></div>`};
// Anima el número y la barra dentro de `root` (si hay una escena de score).
export function runScore(root){
  const w=root.querySelector('.scs-wrap');if(!w)return;const {f,t}=JSON.parse(w.dataset.sc),n=w.querySelector('[data-n]'),bar=w.querySelector('[data-b]'),a=levelOf(f),b=levelOf(t);
  if(still||t<=f){n.textContent=t;bar.style.width=b.pct+'%';return}
  const t0=performance.now(),D=1300;let last=-1;sfx.win?.();
  const step=now=>{if(!w.isConnected)return;const k=Math.min(1,(now-t0)/D),e=1-Math.pow(1-k,3),v=Math.round(f+(t-f)*e);n.textContent=v;
    bar.style.width=(b.lvl>a.lvl?(k<.5?100:b.pct):a.pct+(b.pct-a.pct)*e)+'%';if(v!==last){last=v}if(k<1)requestAnimationFrame(step);else{n.classList.add('pop');if(b.lvl>a.lvl)confetti()}};
  setTimeout(()=>requestAnimationFrame(step),350);
}
export function showScore(sc,onClose){
  const d=document.createElement('div');d.id='scov';d.className='ovl big-ov';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  d.innerHTML=`<div class="ovc wide">${scoreScene(sc)}<button class="big">Continuar</button></div>`;document.body.appendChild(d);runScore(d);
  d.querySelector('button').onclick=()=>{d.remove();onClose?.()};d.querySelector('button').focus();
}
