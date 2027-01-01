import {st} from '../../core/store.js';
import {lessons} from '../../data/exercises.js';
import {mountWorld} from '../../world/engine.js';
import {closeTalk} from '../../world/talk.js';
import {nodeDesc} from '../../data/nodeInfo.js';
import {renderPathPop,renderPathSkip,renderPathUnit,renderNextStage,renderPreviousStage} from '../../wasm/client-logic.js';
const closePop=root=>root.querySelectorAll('.pop').forEach(p=>p.remove());
// Ventana flotante bajo el nodo: título, "Lección k de N" y botón de empezar.
const ids=n=>n.lessons||[n.lessonId],doneN=n=>ids(n).every(i=>st.pl[i]),nextId=n=>ids(n).find(i=>!st.pl[i])||ids(n)[0];
function openPop(root,w,u,n,k,onStart,onIntro,locked){
  const same=root.querySelector('.pop')?.dataset.id===n.id;closePop(root);if(same)return;
  const L=ids(n),c=L.filter(i=>st.pl[i]).length,done=doneN(n),nid=nextId(n),introNode=n.kind==='intro',introUnseen=!!(n.intro&&!st.pl[n.intro.lessonId]);
  const holder=document.createElement('div');
  holder.innerHTML=renderPathPop({
    locked,title:n.title,id:n.id,description:locked?nodeDesc(n):'',
    introNode,introUnseen,boss:n.kind==='boss',real:n.kind==='real',
    hasLessons:!!n.lessons,completedCount:c,lessonCount:L.length,
    nodeIndex:k,nodeCount:u.nodes.length,exerciseCount:lessons[nid]?.length||0,done
  });
  const p=holder.firstElementChild;
  if(!p)throw new Error('Rust no generó la ventana del nodo.');
  p.style.setProperty('--unit',u.color);p.style.setProperty('--unit-d',u.dark);root.appendChild(p);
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
  const holder=document.createElement('div');
  holder.innerHTML=renderPathSkip({n:u.n,section:u.section});
  const sw=holder.firstElementChild;
  if(!sw)throw new Error('Rust no generó el botón para saltar la sección.');
  sw.style.setProperty('--unit',u.color);sw.style.setProperty('--unit-d',u.dark);
  sw.querySelector('.skip').onclick=()=>onSkip?.(u);
  root.insertBefore(sw,firstEntry.w);section.skipWrap=sw;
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
  const holder=document.createElement('div');
  holder.innerHTML=renderNextStage({isOpen,name:u.etapaName,about:u.etapaAbout||u.subjectName});
  const c=holder.firstElementChild;
  if(!c)throw new Error('Rust no generó la tarjeta de siguiente etapa.');
  c.querySelector('button').onclick=onClick;root.appendChild(c);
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
  if(prev!==null){
    const holder=document.createElement('div');
    holder.innerHTML=renderPreviousStage(prev);
    const b=holder.firstElementChild;
    if(!b)throw new Error('Rust no generó el botón de etapa anterior.');
    b.onclick=()=>go(prev);root.appendChild(b)
  }
  const sections=[];
  units.forEach((u,ui)=>{
    const template=document.createElement('template');
    template.innerHTML=renderPathUnit(u);
    const fragment=template.content,mk=fragment.querySelector('.mark');
    if(!mk)throw new Error('Rust no generó el marcador de unidad.');
    // El control de salto se conserva como parte de la sección y se actualiza
    // sin reconstruir el mapa cuando cambia el progreso.
    const section={u,ui,first:u.nodes[0],firstEntry:null,entries:[],skipWrap:null,curId};
    sections.push(section);
    u.nodes.forEach((n,k)=>{
      const w=fragment.querySelectorAll('.nw')[k],b=w.querySelector('.node');
      w.style.setProperty('--unit',u.color);w.style.setProperty('--unit-d',u.dark);
      b.onclick=()=>{const locked=!(doneN(n)||root._pathModel?.curId===n.id);openPop(root,w,u,n,k,onStart,onIntro,locked)};
      const entry={u,n,k,w,b};entries.push(entry);section.entries.push(entry);if(k===0)section.firstEntry=entry;
    });
    mk._unitData=u;
    root.append(fragment);unitObserver.observe(mk);
  });
  if(next)nextCard(root,next,nextOpen,()=>{if(nextOpen)go(next.etapa);else{root._stage=null;root._pathModel.callbacks.onSkip?.(next)}});
  root._pathModel={all:allUnits,units,etapa,nextOpen,sections,callbacks:{onStart,onUnit,onIntro,onSkip}};
  paintProgress(root);
  // marcas = progreso vertical donde empieza cada unidad (se calcula al medir el lienzo)
  root._worldCleanup=mountWorld(cv,units,()=>[...root.querySelectorAll('.mark')].map(m=>(m.offsetTop+m.offsetHeight/2)/root.offsetHeight));
}
