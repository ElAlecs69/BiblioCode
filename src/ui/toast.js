// Avisos flotantes (logros, medallas). Se encolan y se muestran de uno en uno.
import {renderToast} from '../wasm/client-logic.js';
const q=[];let busy=false;
function next(){
  const host=document.getElementById('toasts');
  if(!host||!q.length){busy=false;return}
  busy=true;const t=q.shift(),n=document.createElement('div');
  n.className='toast';if(t.color)n.style.setProperty('--tc',t.color);
  n.innerHTML=renderToast({
    iconHtml:t.icon||'',kicker:t.kicker,title:t.title,text:t.text||''
  });
  host.appendChild(n);requestAnimationFrame(()=>n.classList.add('in'));
  setTimeout(()=>{n.classList.remove('in');setTimeout(()=>{n.remove();next()},350)},t.ms||3200);
}
export function toast(t){q.push(t);if(!busy)next()}
