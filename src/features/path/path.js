import {st} from '../../core/store.js';
import {lessons} from '../../data/exercises.js';
import {mountWorld} from '../../world/engine.js';
import {closeTalk} from '../../world/talk.js';
import {nodeDesc} from '../../data/nodeInfo.js';
const FF='<svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.5v13a1 1 0 0 0 1.6.8l8-6.5a1 1 0 0 0 0-1.6l-8-6.5A1 1 0 0 0 3 5.5zm9 0v13a1 1 0 0 0 1.6.8l8-6.5a1 1 0 0 0 0-1.6l-8-6.5A1 1 0 0 0 12 5.5z"/></svg>';
const OFFSETS=[0,-45,-60,-25,20,0];
const closePop=root=>root.querySelectorAll('.pop').forEach(p=>p.remove());
// Ventana flotante bajo el nodo: título, "Lección k de N" y botón de empezar.
const ids=n=>n.lessons||[n.lessonId],doneN=n=>ids(n).every(i=>st.pl[i]),nextId=n=>ids(n).find(i=>!st.pl[i])||ids(n)[0];
function openPop(root,w,u,n,k,onStart,onIntro,locked){
  const same=root.querySelector('.pop')?.dataset.id===n.id;closePop(root);if(same)return;
  const L=ids(n),c=L.filter(i=>st.pl[i]).length,done=doneN(n),nid=nextId(n),introNode=n.kind==='intro',xp=introNode?30:(lessons[nid]?.length||0)*10+(n.intro&&!st.pl[n.intro.lessonId]?30:0),p=document.createElement('div');
  const sub=introNode?'Animación introductoria':n.intro&&!st.pl[n.intro.lessonId]?'Cinemática introductoria · historia y conceptos':n.kind==='boss'?'Jefe final de la sección · respuestas abiertas':n.kind==='real'?'Ejercicio de la vida real':n.lessons?`Lección ${Math.min(c+1,L.length)} de ${L.length}`:`Lección ${k+1} de ${u.nodes.length}`;
  p.className='pop'+(locked?' closed':'');p.dataset.id=n.id;p.style.setProperty('--unit',u.color);p.style.setProperty('--unit-d',u.dark);
  p.innerHTML=locked?`<h3></h3><p class="cl">🔒 CERRADO</p><p class="ds"></p>`:`<h3></h3><p>${sub}</p><button class="pgo">${done?'REPASAR':n.kind==='boss'?'¡A LUCHAR!':'EMPEZAR'} +${xp+(n.kind==='boss'?20:0)} EXP</button>`;
  p.querySelector('h3').textContent=n.title;if(locked)p.querySelector('.ds').textContent=nodeDesc(n);root.appendChild(p);
  const rr=root.getBoundingClientRect(),wr=w.getBoundingClientRect(),W=Math.min(300,rr.width-24),left=Math.max(12,rr.width/2-W/2),cx=wr.left+wr.width/2-rr.left;
  p.style.width=W+'px';p.style.left=left+'px';p.style.top=wr.bottom-rr.top+6+'px';p.style.setProperty('--ax',cx-left-9+'px');
  p.style.scrollMarginBottom='24px';p.scrollIntoView({block:'nearest',behavior:'smooth'});
  if(!locked)p.querySelector('.pgo').onclick=()=>{
    closePop(root);
    if(introNode){onIntro(u,n);return}
    // La primera lección de la sección abre su cinemática una sola vez. Al terminar,
    // inicia automáticamente la lección; si ya se vio, entra directamente.
    if(n.intro&&!st.pl[n.intro.lessonId])onIntro(u,n.intro,()=>onStart(nid));
    else onStart(nid);
  };
}
function skipControl(root,section,onSkip){
  const {u,first,firstEntry}=section;
  const ui=section.ui,curId=section.curId;
  const needs=ui>0&&!doneN(first)&&first.id!==curId;
  if(!needs){section.skipWrap?.remove();section.skipWrap=null;return}
  if(section.skipWrap)return;
  const sw=document.createElement('div'),sbub=document.createElement('div'),sbtn=document.createElement('button');
  sw.className='nw skipw';sw.style.setProperty('--unit',u.color);sw.style.setProperty('--unit-d',u.dark);
  sbub.className='sbub';sbub.textContent='¿SALTAR AQUÍ?';
  sbtn.className='node skip';sbtn.innerHTML=FF;sbtn.setAttribute('aria-label',`Saltar a la Unidad ${u.n}, Sección ${u.section} con una prueba`);sbtn.onclick=()=>onSkip?.(u);
  sw.append(sbub,sbtn);root.insertBefore(sw,firstEntry.w);section.skipWrap=sw;
}

function paintProgress(root){
  const model=root._pathModel;if(!model)return;
  const {units,sections}=model;
  const all=units.flatMap(u=>u.nodes),curId=(all.find(n=>!doneN(n))||{}).id;
  model.curId=curId;
  sections.forEach(section=>{
    section.curId=curId;
    skipControl(root,section,model.callbacks.onSkip);
    section.entries.forEach(({u,n,k,w,b})=>{
      const done=doneN(n),cur=n.id===curId,open=done||cur;
      w.className='nw'+(cur?' cur':'');
      w.style.setProperty('--p',n.lessons?Math.min(ids(n).filter(i=>st.pl[i]).length+1,n.lessons.length)/n.lessons.length:1);
      b.className='node '+(done?'done':cur?'':'lock')+(n.kind==='boss'?' boss':'');
      b.textContent=done?'✓':n.icon;
      const c=ids(n).filter(i=>st.pl[i]).length;
      if(n.lessons&&c&&!done){const badge=document.createElement('span');badge.className='cnt';badge.textContent=c+'/'+n.lessons.length;b.appendChild(badge)}
      b.setAttribute('aria-label',open?n.title:'Cerrado: '+n.title);
      let start=w.querySelector('.start');
      if(cur&&!start){start=document.createElement('div');start.className='start';start.textContent='EMPEZAR';w.insertBefore(start,b)}
      else if(!cur&&start)start.remove();
    });
  });
  closePop(root);
}

// Cada etapa es una pantalla aparte. Se abre al terminar (o saltar) lo anterior, o si ya se empezó.
const stageView=(units,picked)=>{
  const stages=[...new Set(units.map(u=>u.etapa))];
  const started=u=>u.nodes.some(n=>ids(n).some(x=>st.pl[x]));
  const open=stages.filter((e,i)=>!i||units.slice(0,units.findIndex(u=>u.etapa===e)).every(u=>u.nodes.every(doneN))||units.some(u=>u.etapa===e&&started(u)));
  const etapa=open.includes(picked)?picked:open.at(-1),i=stages.indexOf(etapa);
  const next=units.find(u=>u.etapa===stages[i+1])||null;
  return {shown:units.filter(u=>u.etapa===etapa),etapa,prev:i>0?stages[i-1]:null,next,nextOpen:!!next&&open.includes(next.etapa)};
};
function nextCard(root,u,isOpen,onClick){
  const c=document.createElement('section');c.className='nextstage';
  c.innerHTML='<span>¿Qué sigue después?</span><h3></h3><p></p><button></button>';
  c.querySelector('h3').textContent=(isOpen?'':'🔒 ')+u.etapaName;c.querySelector('p').textContent=u.etapaAbout||u.subjectName;
  const b=c.querySelector('button');b.textContent=isOpen?'IR A LA '+u.etapaName.toUpperCase():'¿SALTAR AQUÍ?';b.onclick=onClick;root.appendChild(c);
}

// Refresca clases, contadores y progreso sin destruir el canvas ni reinstalar
// observadores. Esto se usa después de completar una lección.
export function updatePath(root,units,callbacks){
  const v=stageView(units,root._stage),m=root._pathModel;
  if(m?.all!==units||m.etapa!==v.etapa||m.nextOpen!==v.nextOpen){renderPath(root,units,callbacks);return}
  root._pathModel.callbacks=callbacks;
  paintProgress(root);
}

export function renderPath(root,allUnits,{onStart,onUnit,onIntro,onSkip}){
  const {shown:units,etapa,prev,next,nextOpen}=stageView(allUnits,root._stage);
  // Cambiar de etapa reconstruye la pantalla y vuelve arriba.
  const go=e=>{root._stage=e;renderPath(root,allUnits,root._pathModel.callbacks);root.scrollIntoView({block:'start'})};
  root._worldCleanup?.();root._worldCleanup=null;
  root._unitObserver?.disconnect();root._unitObserver=null;
  closeTalk(root);root.innerHTML='';
  const cv=document.createElement('canvas');cv.setAttribute('aria-hidden','true');root.appendChild(cv);
  if(!root._pop){root._pop=1;document.addEventListener('click',e=>{if(!e.target.closest('.pop,.node'))closePop(root)});document.addEventListener('keydown',e=>e.key==='Escape'&&closePop(root))}
  const all=units.flatMap(u=>u.nodes),curId=(all.find(n=>!doneN(n))||{}).id;   // la primera lección sin completar
  const unitObserver=new IntersectionObserver(([e])=>{if(e.isIntersecting)onUnit(e.target._unitData)} ,{rootMargin:'-10% 0px -75% 0px'});
  root._unitObserver=unitObserver;
  if(prev!==null){const b=document.createElement('button');b.className='prevstage';b.textContent='← Etapa '+prev;b.onclick=()=>go(prev);root.appendChild(b)}
  const sections=[];
  units.forEach((u,ui)=>{
    const mk=document.createElement('div'),mb=document.createElement('b'),ms=document.createElement('small');mk.className='mark';mb.textContent=u.place+' · '+u.hero;ms.textContent=u.note;mk.append(mb,ms);root.appendChild(mk);
    // El control de salto se conserva como parte de la sección y se actualiza
    // sin reconstruir el mapa cuando cambia el progreso.
    const section={u,ui,first:u.nodes[0],firstEntry:null,entries:[],skipWrap:null,curId};
    sections.push(section);
    u.nodes.forEach((n,k)=>{
      const w=document.createElement('div'),b=document.createElement('button');
      w.style.marginLeft=OFFSETS[k%OFFSETS.length]*2+'px';
      w.style.setProperty('--unit',u.color);w.style.setProperty('--unit-d',u.dark);
      b.onclick=()=>{const locked=!(doneN(n)||root._pathModel?.curId===n.id);openPop(root,w,u,n,k,onStart,onIntro,locked)};
      w.appendChild(b);root.appendChild(w);
      const entry={u,n,k,w,b};section.entries.push(entry);if(k===0)section.firstEntry=entry;
    });
    mk._unitData=u;unitObserver.observe(mk);
  });
  if(next)nextCard(root,next,nextOpen,()=>{if(nextOpen)go(next.etapa);else{root._stage=null;root._pathModel.callbacks.onSkip?.(next)}});
  root._pathModel={all:allUnits,units,etapa,nextOpen,sections,callbacks:{onStart,onUnit,onIntro,onSkip}};
  paintProgress(root);
  // marcas = progreso vertical donde empieza cada unidad (se calcula al medir el lienzo)
  root._worldCleanup=mountWorld(cv,units,()=>[...root.querySelectorAll('.mark')].map(m=>(m.offsetTop+m.offsetHeight/2)/root.offsetHeight));
}
