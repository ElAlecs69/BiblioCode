// Avisos flotantes (logros, medallas). Se encolan y se muestran de uno en uno.
const q=[];let busy=false;
function next(){
  const host=document.getElementById('toasts');
  if(!host||!q.length){busy=false;return}
  busy=true;const t=q.shift(),n=document.createElement('div');
  n.className='toast';if(t.color)n.style.setProperty('--tc',t.color);
  n.innerHTML=`<div class="ti">${t.icon}</div><div class="tx"><small>${t.kicker}</small><b></b><span></span></div>`;
  n.querySelector('b').textContent=t.title;n.querySelector('span').textContent=t.text||'';
  host.appendChild(n);requestAnimationFrame(()=>n.classList.add('in'));
  setTimeout(()=>{n.classList.remove('in');setTimeout(()=>{n.remove();next()},350)},t.ms||3200);
}
export function toast(t){q.push(t);if(!busy)next()}
