import {st} from '../../core/store.js';
import {ACH,DIFFS,CATS} from '../../data/achievements.js';
import {face} from './faces.js';
import {progressOf} from './engine.js';
import {track} from '../progress/track.js';

const F={cat:'all',diff:-1,status:'all',sort:'cat',q:'',lim:40};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt=n=>n.toLocaleString('es-MX');
const when=t=>new Date(t).toLocaleDateString(document.documentElement.lang||'es-MX',{day:'numeric',month:'short',year:'numeric'});
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const pct=a=>{const p=progressOf(a);return p?p.v/p.n:0};

function visible(){
  let l=ACH.filter(a=>{
    const on=!!st.ach[a.id];
    if(F.cat!=='all'&&a.cat!==F.cat)return false;
    if(F.diff>=0&&a.d!==F.diff)return false;
    if(F.status==='on'&&!on)return false;if(F.status==='off'&&on)return false;
    if(F.q){const hay=norm(on||!a.secret?a.name+' '+a.desc:'');if(!hay.includes(norm(F.q)))return false}
    return true;
  });
  if(F.sort==='diff')l=[...l].sort((a,b)=>a.d-b.d);
  if(F.sort==='recent')l=[...l].filter(a=>st.ach[a.id]).sort((a,b)=>st.ach[b.id]-st.ach[a.id]);
  if(F.sort==='close')l=[...l].filter(a=>!st.ach[a.id]&&!a.secret).sort((a,b)=>pct(b)-pct(a));
  return l;
}
function row(a,since){
  const on=!!st.ach[a.id],hide=a.secret&&!on,p=progressOf(a),d=DIFFS[a.d],isNew=on&&st.ach[a.id]>since;
  const body=hide?`<h3>???</h3><p>Logro secreto. Descúbrelo mientras aprendes.</p>`
   :`<h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p>${on?`<small class="when">Desbloqueado el ${when(st.ach[a.id])}</small>`:p?`<div class="ap" role="progressbar" aria-valuemin="0" aria-valuemax="${p.n}" aria-valuenow="${Math.floor(p.v)}"><i style="width:${p.v/p.n*100}%"></i><span>${fmt(Math.floor(p.v))} / ${fmt(p.n)}</span></div>`:''}`;
  return `<article class="ach${on?' on':''}${isNew?' new':''}" style="--dc:${hide?'#3b4d57':d.c}"><div class="fc">${face(hide?-1:a.d,52,!on)}</div>
<div class="am">${body}</div><div class="ar"><span class="dn">${hide?'Secreto':d.n}</span><b>${on?'✓':''} ${hide?'?':'💎 '+d.gems}</b>${isNew?'<em>NUEVO</em>':''}</div></article>`;
}
export function renderAchievements(root,{fresh=false}={}){
  const since=root._since??(root._since=st.aseen||0);
  if(fresh){root._since=st.aseen||0;st.aseen=Date.now()}
  const total=ACH.length,done=Object.keys(st.ach).length,gems=ACH.filter(a=>st.ach[a.id]).reduce((s,a)=>s+DIFFS[a.d].gems,0),per=done/total*100;
  const R=34,C=2*Math.PI*R;
  const dchips=DIFFS.map((d,i)=>{const t=ACH.filter(a=>a.d===i),o=t.filter(a=>st.ach[a.id]).length;
    return `<button class="dchip${F.diff===i?' sel':''}" data-diff="${i}" style="--dc:${d.c}" aria-pressed="${F.diff===i}">${face(i,34)}<span>${d.n}</span><small>${o}/${t.length}</small></button>`}).join('');
  const cats=[{k:'all',n:'Todos',icon:'✨'},...CATS].map(c=>{const n=c.k==='all'?total:ACH.filter(a=>a.cat===c.k).length;
    return `<button class="cat${F.cat===c.k?' sel':''}" data-cat="${c.k}" aria-pressed="${F.cat===c.k}">${c.icon} ${c.n} <small>${n}</small></button>`}).join('');
  root.innerHTML=`<h1 class="ph">Logros</h1>
<div class="ahero"><svg viewBox="0 0 80 80" width="92" height="92" role="img" aria-label="${done} de ${total} logros"><circle cx="40" cy="40" r="${R}" fill="none" stroke="var(--line)" stroke-width="9"/><circle cx="40" cy="40" r="${R}" fill="none" stroke="var(--y)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C*per/100} ${C}" transform="rotate(-90 40 40)"/><text x="40" y="46" text-anchor="middle" font-size="17" font-weight="900" fill="var(--tx)" font-family="Nunito,sans-serif">${Math.floor(per)}%</text></svg>
<div><h2>${fmt(done)} de ${fmt(total)} logros</h2><p>Has ganado <b>${fmt(gems)} 💎</b> con ellos.</p></div></div>
<div class="dchips" role="group" aria-label="Filtrar por dificultad">${dchips}</div>
<div class="afil"><input class="inp" id="aq" type="search" placeholder="Buscar logros…" aria-label="Buscar logros" autocomplete="off" value="${esc(F.q)}">
<select id="as" aria-label="Estado"><option value="all">Todos</option><option value="on">Desbloqueados</option><option value="off">Pendientes</option></select>
<select id="ao" aria-label="Orden"><option value="cat">Orden del catálogo</option><option value="diff">Por dificultad</option><option value="close">Más cerca de lograrse</option><option value="recent">Recientes</option></select></div>
<div class="cats" role="group" aria-label="Filtrar por categoría">${cats}</div>
<div class="alist" id="alist" aria-live="polite"></div><div id="amore"></div>`;
  root.querySelector('#as').value=F.status;root.querySelector('#ao').value=F.sort;
  const paint=()=>{
    const l=visible(),shown=l.slice(0,F.lim);
    root.querySelector('#alist').innerHTML=shown.length?shown.map(a=>row(a,since)).join(''):'<p class="aempty">Ningún logro coincide con estos filtros.</p>';
    root.querySelector('#amore').innerHTML=l.length>F.lim?`<button class="big" id="more">Mostrar más (${l.length-F.lim})</button>`:'';
    root.querySelectorAll('.dchip').forEach(b=>{const s=F.diff===+b.dataset.diff;b.classList.toggle('sel',s);b.setAttribute('aria-pressed',s)});
    root.querySelectorAll('.cat').forEach(b=>{const s=F.cat===b.dataset.cat;b.classList.toggle('sel',s);b.setAttribute('aria-pressed',s)});
  };
  root.onclick=e=>{
    const d=e.target.closest('[data-diff]'),c=e.target.closest('[data-cat]');
    if(d){F.diff=F.diff===+d.dataset.diff?-1:+d.dataset.diff;F.lim=40;paint()}
    else if(c){F.cat=c.dataset.cat;F.lim=40;paint()}
    else if(e.target.id==='more'){F.lim+=40;paint()}
  };
  root.querySelector('#aq').oninput=e=>{F.q=e.target.value.trim();F.lim=40;paint();if(norm(F.q)==='manzana'&&!st.c.apple)track.poke('apple')};
  root.querySelector('#as').onchange=e=>{F.status=e.target.value;F.lim=40;paint()};
  root.querySelector('#ao').onchange=e=>{F.sort=e.target.value;F.lim=40;paint()};
  paint();
}
