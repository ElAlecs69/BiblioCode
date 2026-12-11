import {speak} from '../../core/voice.js';
import {GUIDE} from '../../data/guide.js';
import {avatar} from '../profile/profile.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const ARROW='<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 8H2M7 3L2 8l5 5"/></svg>';
const say=speak;
export function renderGuide(root,unit){
  const g=GUIDE[unit.id];
  if(!g){root.innerHTML=`<button class="gback" data-view="learn">${ARROW}<span>Regresar</span></button><p class="aempty">Esta unidad aún no tiene guía.</p>`;return}
  const hero=avatar({skin:'#fcd5b0',glass:0,acc:0,aura:'',name:g.hero.name,...g.hero},150);
  root.innerHTML=`<button class="gback" data-view="learn">${ARROW}<span>Regresar</span></button><hr class="phr">
<div class="ghero"><div class="gimg" style="--u:${unit.color}">${hero}<span>📖</span></div><div><h1>Guía de la sección ${unit.section}</h1><p>${esc(unit.title)}. ${esc(g.intro)}</p><small class="mu">${esc(unit.place)}</small></div></div>
<hr class="phr"><input class="inp" id="gq" type="search" placeholder="Buscar en el diccionario…" aria-label="Buscar en la guía" autocomplete="off"><div id="gbody"></div>`;
  const body=root.querySelector('#gbody');
  const paint=q=>{
    const k=norm(q),has=s=>!k||norm(s).includes(k);
    const terms=g.terms.filter(x=>has(x.t+' '+x.d+' '+(x.f||'')));
    const facts=g.facts.filter(has),time=g.time.filter(x=>has(x[0]+' '+x[1]));
    body.innerHTML=(terms.length?`<h3 class="gl">CONCEPTOS CLAVE</h3>${terms.map(x=>`<div class="gb"><button class="spk" data-say="${esc(x.t+'. '+x.d)}" aria-label="Escuchar ${esc(x.t)}">🔊</button><div><b class="gt">${esc(x.t)}</b>${x.f?`<code>${esc(x.f)}</code>`:''}<p>${esc(x.d)}</p></div></div>`).join('')}`:'')
     +(facts.length?`<h3 class="gl">DATOS CURIOSOS</h3>${facts.map(x=>`<div class="gb fact"><span class="gi">💡</span><p>${esc(x)}</p></div>`).join('')}`:'')
     +(time.length?`<h3 class="gl">LÍNEA DEL TIEMPO</h3><div class="tl2">${time.map(x=>`<div class="te"><span class="ty">${esc(x[0])}</span><p>${esc(x[1])}</p></div>`).join('')}</div>`:'')
     ||'<p class="aempty">Nada coincide con tu búsqueda.</p>';
  };
  paint('');
  root.querySelector('#gq').oninput=e=>paint(e.target.value.trim());
  root.onclick=e=>{const b=e.target.closest('[data-say]');if(b)say(b.dataset.say)};
}
