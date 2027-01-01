// Ventanas emergentes al pasar el cursor por los íconos de arriba a la derecha (programa educativo, racha, gemas, vidas). En pantallas táctiles, con un toque.
import {st,save,MAX_HP,infinite,today} from '../../core/store.js';
import {courses,programCatalog,course,setCourse} from '../../data/course.js';
import {HP_PRICE} from '../../data/shop.js';
import {levelOf,scoreOf} from '../score/score.js';
import {renderHeaderPop} from '../../wasm/client-logic.js';
let box,cur,timer;
const hide=()=>{clearTimeout(timer);box?.remove();box=null;cur=null};
const later=()=>{clearTimeout(timer);timer=setTimeout(hide,180)};
const DAYS=['L','Ma','Mi','J','V','S','D'];
export const weekDays=()=>week();
function week(){const n=new Date(),dow=(n.getDay()+6)%7,mon=new Date(n.getFullYear(),n.getMonth(),n.getDate()-dow);
  return DAYS.map((d,i)=>{const x=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+i);return {d,on:!!(st.act||{})[x.toDateString()],now:i===dow,past:i<dow}})}
const left=()=>{const e=new Date();e.setHours(24,0,0,0);const m=Math.max(0,e-Date.now()),h=Math.floor(m/36e5);return h?`${h} h ${Math.floor(m%36e5/6e4)} min`:`${Math.floor(m/6e4)} min`};
function popData(kind){
  if(kind==='course'){
    const active=courses.map(c=>({
      id:c.id,name:c.name,badge:c.badge,level:c.level,statusLabel:c.statusLabel,
      scoreLevel:levelOf(scoreOf(c.id)).lvl,selected:c.id===course.id
    }));
    const ids=new Set(courses.map(c=>c.id));
    const upcoming=programCatalog.filter(c=>!ids.has(c.id)).map(c=>({
      name:c.name,badge:c.badge,level:c.level
    }));
    return {kind,courses:active,upcoming};
  }
  if(kind==='streak')return {
    kind,streak:st.s,todayDone:!!(st.act||{})[today],days:week().map(x=>({
      label:x.d,on:x.on,now:x.now
    })),protectors:st.prot||0,bestStreak:st.bs||0
  };
  if(kind==='gems')return {kind,gems:st.g};
  const full=st.hp>=MAX_HP,inf=infinite();
  return {
    kind,hp:st.hp,maxHp:MAX_HP,infinite:inf,full,
    timeLeft:full||inf?'':left(),price:HP_PRICE,
    canBuy:!full&&st.g>=HP_PRICE
  };
}
function open(el){
  const k=el.dataset.pop;if(cur===el&&box)return;hide();cur=el;box=document.createElement('div');box.className='hpop';box.setAttribute('role','dialog');box.innerHTML=renderHeaderPop(popData(k));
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
