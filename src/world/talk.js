// Personajes interactivos del paisaje: al tocar a uno aparece un globo estilo Undertale (nombre + datos, texto que se escribe solo).
import {tone} from '../core/audio.js';
import {translateTexts} from '../i18n/i18n.js';
import {renderWorldTalkShell} from '../wasm/client-logic.js';
export const closeTalk=root=>root.querySelectorAll('.ut').forEach(n=>{clearInterval(n._tw);n._languageChanged&&window.removeEventListener('i18n:languagechange',n._languageChanged);n.remove()});
export function bindTalk(cv,hits,dims,onFind){
  const find=e=>{const r=cv.getBoundingClientRect(),[W,H]=dims(),x=(e.clientX-r.left)/r.width*W,y=(e.clientY-r.top)/r.height*H;
    return {r,W,H,h:hits.find(h=>Math.abs(x-h.x)<=(h.l.bld?16:9)&&y<=h.y+3&&y>=h.y-(h.l.bld?(h.l.mk||27)+4:30))}};
  const move=e=>{cv.style.cursor=find(e).h?'pointer':''};
  const click=e=>{const {h,r,W,H}=find(e),root=cv.parentElement;if(!h)return closeTalk(root);onFind?.(h.l);openTalk(root,h.tk||h.l.talk,h.x/W*r.width,(h.y-(h.l.bld?(h.l.mk||27)+4:31))/H*r.height)};
  cv.addEventListener('mousemove',move);cv.addEventListener('click',click);
  return ()=>{cv.removeEventListener('mousemove',move);cv.removeEventListener('click',click);cv.style.cursor=''};
}
// dock=true: la caja se ancla abajo del contenedor (como en Undertale) en vez de flotar sobre el personaje.
export function openTalk(root,T,cx,ty,dock=false){
  closeTalk(root);const b=document.createElement('div');b.className='ut';b.style.setProperty('--c',T.c||'#ffd23f');
  b.innerHTML=renderWorldTalkShell();b.firstChild.textContent=T.n;root.appendChild(b);
  if(dock)b.classList.add('dock');
  else{const w=Math.min(320,root.clientWidth-16),left=Math.max(8,Math.min(root.clientWidth-w-8,cx-w/2));
    b.style.width=w+'px';b.style.left=left+'px';b.style.bottom=(root.clientHeight-ty)+'px';b.style.setProperty('--ax',Math.max(14,Math.min(w-30,cx-left-8))+'px');
    // Si no cabe arriba (queda bajo el encabezado de la sección o fuera de la pantalla), el globo pasa debajo del personaje.
    const hd=document.querySelector('#view-learn .banner'),min=Math.max(hd?hd.getBoundingClientRect().bottom:0,0)+8;
    if(b.getBoundingClientRect().top<min){b.classList.add('below');b.style.bottom='auto';b.style.top=(ty+44)+'px'}
    b.style.scrollMarginTop='90px';b.scrollIntoView({block:'nearest',behavior:'smooth'})}
  let pg=0,done=false,pages=(T.t||[]).slice();const p=b.querySelector('p'),nx=b.querySelector('.nx');
  // Evita que el traductor observe cada carácter del efecto de escritura.
  p.dataset.noTranslate='true';
  const full=()=>'* '+(pages[pg]||''),say=()=>{const s=full();done=false;nx.style.visibility='hidden';p.textContent='';let k=0;clearInterval(b._tw);
    b._tw=setInterval(()=>{p.textContent=s.slice(0,++k);if(k%2===0&&s[k-1]!==' ')tone(280+(T.n.length*23%220),0,.03,'square',.03);
      if(k>=s.length){clearInterval(b._tw);done=true;nx.style.visibility='visible'}},26)};
  const translatePages=async()=>{const lang=document.documentElement.lang||'es',source=(T.t||[]).slice(),translated=await translateTexts(source);if(!b.isConnected||lang!==(document.documentElement.lang||'es'))return;pages=translated;if(pg>=pages.length)pg=0;say()};
  b._languageChanged=()=>translatePages();window.addEventListener('i18n:languagechange',b._languageChanged);
  b.onclick=e=>{e.stopPropagation();if(!done){clearInterval(b._tw);p.textContent=full();done=true;nx.style.visibility='visible';return}
    if(++pg>=pages.length)return closeTalk(root);say()};
  translatePages();
}
