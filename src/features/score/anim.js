// Animación de score: el toro sobre una plataforma y el número que sube (como en Duolingo). Se usa al final de una lección,
// al determinar el nivel inicial y al saltar con una prueba. `sc` = {name,badge,from,to,lvl,up,title?}
import {bullSvg} from '../../ui/mascot.js';
import {levelOf} from './score.js';
import {sfx} from '../../core/audio.js';
import {confetti} from '../../ui/effects.js';
import {renderScoreOverlay,renderScoreScene} from '../../wasm/client-logic.js';
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
export const scoreScene=sc=>{
  const a=levelOf(sc.from),b=levelOf(sc.to),up=!!(sc.up||b.lvl>a.lvl);
  return renderScoreScene({
    from:sc.from,to:sc.to,badge:sc.badge,
    title:sc.title||(sc.to>sc.from?'¡Aumentaste tu score de '+sc.name+'!':'Tu score de '+sc.name),
    up,previousLevel:a.lvl,level:b.lvl,need:b.need,into:b.into,
    previousPct:a.pct,pct:b.pct,
    bullHtml:bullSvg(sc.to>sc.from?'happy':'talk',150,138)
  });
};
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
  d.innerHTML=renderScoreOverlay({sceneHtml:scoreScene(sc)});document.body.appendChild(d);runScore(d);
  d.querySelector('button').onclick=()=>{d.remove();onClose?.()};d.querySelector('button').focus();
}
