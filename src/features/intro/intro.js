// Reproductor de animaciones introductorias: pantalla completa, lienzo pixelado + texto nítido superpuesto + diálogo con máquina de escribir.
import {st,save,addGems,addXp} from '../../core/store.js';
import {sfx} from '../../core/audio.js';
import {speak,hush} from '../../core/voice.js';
import {translateTexts} from '../../i18n/i18n.js';
import {conteoIntro} from './conteo.js';
import {urukIntro} from './uruk.js';
import {calculusIntros} from './calculus.js';
import {extIntros} from './ext.js';
import {societyIntros} from './society.js';
import {geometryIntros} from './geometry.js';
import {confetti} from '../../ui/effects.js';
const INTROS={conteo:conteoIntro,uruk:urukIntro,...calculusIntros,...extIntros,...societyIntros,...geometryIntros};
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
export function playIntro(u,n,done){
  const D=INTROS[u.id];if(!D){done?.();return;}
  let i=0,raf=0,tw=0,t0=performance.now();const el=document.createElement('div');el.id='intro';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  el.style.setProperty('--unit',u.color);el.style.setProperty('--unit-d',u.dark);
  el.innerHTML=`<div class="itop"><button class="x" aria-label="Salir">✕</button><div class="idots"></div><button class="ispk" aria-label="Escuchar">🔊</button></div>
<div class="iw"><canvas width="${D.w}" height="${D.h}" aria-hidden="true"></canvas><canvas class="lab" aria-hidden="true"></canvas></div>
<div class="ibox"><small></small><h2></h2><p></p></div>
<div class="inav"><button class="iback">◀ Atrás</button><button class="big inext">Siguiente ▶</button></div>`;
  document.body.appendChild(el);
  const $=s=>el.querySelector(s),cv=$('canvas'),g=cv.getContext('2d'),lc=$('.lab'),lg=lc.getContext('2d');
  // El texto se traduce completo antes de animar el efecto de máquina de escribir.
  $('.ibox').dataset.noTranslate='true';let showToken=0;
  const labels=()=>{const cw=cv.clientWidth,ch=cv.clientHeight,dp=devicePixelRatio||1;
    if(lc.width!==Math.round(cw*dp)||lc.height!==Math.round(ch*dp)){lc.width=Math.round(cw*dp);lc.height=Math.round(ch*dp)}
    lg.setTransform(dp,0,0,dp,0,0);lg.clearRect(0,0,cw,ch);const r=cw/D.w;lg.shadowColor='rgba(0,0,0,.3)';lg.shadowBlur=3;
    (g.L||[]).forEach(([s,x,y,c,f,al])=>{lg.font=`900 ${f*r*.62}px Nunito,"Segoe UI",sans-serif`;lg.textAlign=al;lg.fillStyle=c;lg.fillText(s,x*r,y*r)})};
  const close=ok=>{cancelAnimationFrame(raf);clearInterval(tw);hush();el.remove();document.removeEventListener('keydown',key);window.removeEventListener('i18n:languagechange',languageChanged);if(ok)done?.()};
  let pending=null;
  // Un clic (o Siguiente) mientras se escribe muestra el texto completo.
  const reveal=()=>{if(pending===null)return false;clearInterval(tw);$('.ibox p').textContent=pending;pending=null;return true};
  const type=s=>{clearInterval(tw);const p=$('.ibox p');pending=null;if(still){p.textContent=s;return}p.textContent='';pending=s;let k=0;tw=setInterval(()=>{k+=2;p.textContent=s.slice(0,k);if(k>=s.length){clearInterval(tw);pending=null}},14)};
  const show=async()=>{const sceneIndex=i,token=++showToken,s=D.scenes[sceneIndex];
    const [tag,title,text]=await translateTexts([s.tag,s.title,s.text]);
    if(!el.isConnected||token!==showToken||sceneIndex!==i)return;
    $('.ibox small').textContent=tag+' · '+(sceneIndex+1)+'/'+D.scenes.length;$('.ibox h2').textContent=title;type(text);
    $('.idots').innerHTML=D.scenes.map((_,k)=>`<i class="${k<=i?'on':''}"></i>`).join('');$('.iback').style.visibility=i?'visible':'hidden';
    $('.inext').textContent=i===D.scenes.length-1?'¡Empezar!':'Siguiente ▶'};
  const languageChanged=()=>show();
  const finish=()=>{if(!st.pl[n.lessonId]){st.pl[n.lessonId]=1;addXp(D.xp);addGems(5);sfx.win();confetti()}save();close(true)};
  const next=()=>{if(reveal())return;if(i>=D.scenes.length-1)return finish();i++;show()};
  const key=e=>{if(e.key==='Escape')close(false);else if(e.key==='ArrowRight'||e.key==='Enter')next();else if(e.key==='ArrowLeft'&&i){i--;show()}};
  el.addEventListener('click',e=>{if(!e.target.closest('button'))reveal()});$('.inext').onclick=next;$('.iback').onclick=()=>{if(i){i--;show()}};$('.x').onclick=()=>close(false);$('.ispk').onclick=()=>speak($('.ibox h2').textContent+'. '+$('.ibox p').textContent);
  document.addEventListener('keydown',key);window.addEventListener('i18n:languagechange',languageChanged);
  const loop=now=>{raf=requestAnimationFrame(loop);g.L=[];D.scenes[i].paint(g,still?0:(now-t0)/1000);labels()};loop(t0);show();$('.inext').focus();
}
