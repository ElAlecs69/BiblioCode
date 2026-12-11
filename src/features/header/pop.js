// Ventanas emergentes al pasar el cursor por los íconos de arriba a la derecha (programa educativo, racha, gemas, vidas). En pantallas táctiles, con un toque.
import {st,save,MAX_HP,infinite,today} from '../../core/store.js';
import {courses,programCatalog,course,setCourse} from '../../data/course.js';
import {HP_PRICE} from '../../data/shop.js';
import {levelOf,scoreOf} from '../score/score.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let box,cur,timer;
const hide=()=>{clearTimeout(timer);box?.remove();box=null;cur=null};
const later=()=>{clearTimeout(timer);timer=setTimeout(hide,180)};
const DAYS=['L','Ma','Mi','J','V','S','D'];
export const weekDays=()=>week();
function week(){const n=new Date(),dow=(n.getDay()+6)%7,mon=new Date(n.getFullYear(),n.getMonth(),n.getDate()-dow);
  return DAYS.map((d,i)=>{const x=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+i);return {d,on:!!(st.act||{})[x.toDateString()],now:i===dow,past:i<dow}})}
const left=()=>{const e=new Date();e.setHours(24,0,0,0);const m=Math.max(0,e-Date.now()),h=Math.floor(m/36e5);return h?`${h} h ${Math.floor(m%36e5/6e4)} min`:`${Math.floor(m/6e4)} min`};
const BODY={
  course:()=>`<h4>PROGRAMAS EDUCATIVOS</h4><div class="psc">Disponibles</div>${courses.map(c=>`<button class="pc${c.id===course.id?' on':''}" data-course="${c.id}"><span class="crs">${c.badge}</span><span class="pcmeta"><b>${esc(c.name)}</b><small>${esc(c.level)} · ${esc(c.statusLabel)}</small></span><em class="plv">Nivel ${levelOf(scoreOf(c.id)).lvl}</em></button>`).join('')}
    <div class="psc">En preparación</div>${programCatalog.filter(c=>!courses.some(a=>a.id===c.id)).map(c=>`<div class="pc upcoming" aria-disabled="true"><span class="crs">${c.badge}</span><span class="pcmeta"><b>${esc(c.name)}</b><small>${esc(c.level)}</small></span><em class="plv">Próximamente</em></div>`).join('')}`,
  streak:()=>{const w=week(),done=!!(st.act||{})[today];return `<div class="pbig"><h3 class="y">${st.s} ${st.s===1?'día':'días'} de racha</h3><p>${done?'¡Hoy ya cumpliste! Vuelve mañana para mantenerla.':'¡Completa una lección hoy y extiende tu racha!'}</p></div>
    <div class="wk7">${w.map(x=>`<div class="${x.on?'on':''}${x.now?' now':''}"><small>${x.d}</small><i>${x.on?'✓':''}</i></div>`).join('')}</div>
    <div class="pmini">🧊 <b>${st.prot||0}</b> protectores · Mejor racha: <b>${st.bs||0}</b></div>`},
  gems:()=>`<div class="prow"><span class="pico">💎</span><div><h3>Gemas</h3><p>Tienes ${st.g} gemas</p><button class="plink" data-view="shop">IR A LA TIENDA</button></div></div>`,
  hp:()=>{const inf=infinite(),full=st.hp>=MAX_HP;return `<h3 class="pc2">Vidas</h3><div class="hr">${Array.from({length:MAX_HP},(_,i)=>`<span class="${i<st.hp||inf?'f':'e'}">${i<st.hp||inf?'❤️':'🤍'}</span>`).join('')}</div>
    <p class="pc2">${inf?'¡Vidas ilimitadas con tu pase Élite!':full?'¡Tienes todas tus vidas!':`Todas se recargan a medianoche, en <b class="r">${left()}</b>.`}</p>
    <button class="po" data-view="shop"><span>💗</span>VIDAS ILIMITADAS</button>
    <button class="po" data-hp ${full||st.g<HP_PRICE?'disabled':''}><span>❤️</span>RECUPERA TUS VIDAS<em>💎 ${HP_PRICE}</em></button>
    <button class="po" data-view="practice"><span>🏋️</span>PRACTICA PARA GANAR VIDAS</button>`}
};
function open(el){
  const k=el.dataset.pop;if(cur===el&&box)return;hide();cur=el;box=document.createElement('div');box.className='hpop';box.setAttribute('role','dialog');box.innerHTML=BODY[k]();
  document.body.appendChild(box);const r=el.getBoundingClientRect(),w=Math.min(340,innerWidth-16);box.style.width=w+'px';
  box.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right-w+(k==='course'?w-r.width-12:0)))+'px';box.style.top=r.bottom+8+'px';
  box.onmouseenter=()=>clearTimeout(timer);box.onmouseleave=later;
}
export function initHeaderPops({onCourse}){
  const stats=document.getElementById('stats');
  stats.addEventListener('mouseover',e=>{const el=e.target.closest('[data-pop]');if(el&&matchMedia('(hover:hover)').matches){clearTimeout(timer);open(el)}});
  stats.addEventListener('mouseout',e=>{if(e.target.closest('[data-pop]'))later()});
  stats.addEventListener('click',e=>{const el=e.target.closest('[data-pop]');if(!el)return;cur===el&&box?hide():open(el)});
  document.addEventListener('click',e=>{if(box&&!e.target.closest('.hpop,[data-pop]'))hide();
    const c=e.target.closest('.hpop [data-course]');if(c){hide();setCourse(c.dataset.course);onCourse();return}
    if(e.target.closest('.hpop [data-hp]')&&st.g>=HP_PRICE&&st.hp<MAX_HP){st.g-=HP_PRICE;st.hp=MAX_HP;save();const el=cur;hide();onCourse(true)}
    if(e.target.closest('.hpop [data-view]'))setTimeout(hide,0)});
  document.addEventListener('keydown',e=>e.key==='Escape'&&hide());
  addEventListener('scroll',hide,{passive:true});
}
