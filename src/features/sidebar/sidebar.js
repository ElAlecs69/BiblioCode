import {$} from '../../core/dom.js';
import {st,infinite} from '../../core/store.js';
import {course} from '../../data/course.js';
import {badge} from '../leagues/badges.js';
import {standing} from '../leagues/standing.js';
import {rankings} from '../leagues/leagues.js';
import {levelOf,scoreOf} from '../score/score.js';
import {todaysQuests} from '../challenges/engine.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function renderStats(){
  $('stats').innerHTML=`<button class="si" data-pop="course" aria-label="Mis programas educativos"><span class="crs">${course.badge}</span><b>${levelOf(scoreOf(course.id)).lvl}</b></button><button class="si" data-pop="streak" aria-label="Racha"><span class="fl" id="fl">🔥</span> <b class="y">${st.s}</b></button><button class="si" data-pop="gems" aria-label="Gemas">💎 <b class="b">${st.g}</b></button><button class="si" data-pop="hp" aria-label="${infinite()?'Vidas ilimitadas (Pase Élite)':'Vidas'}">❤️ ${infinite()?'<b class="r inf" title="Pase Élite: vidas ilimitadas">∞</b>':`<b class="r">${st.hp}</b>`}</button>`;
}
export function renderLeague(){
  const s=standing(),rows=rankings(),me=rows.findIndex(r=>r.me),from=Math.max(0,Math.min(me-2,rows.length-5));
  $('league').innerHTML=`<h3 class="lh">${badge(s.league,s.i,34)} Liga ${s.league.name} ${s.div}</h3>`+rows.slice(from,from+5).map((r,i)=>`<button class="lr lrb${r.me?' me':''}" data-player="${r.id}"><span>#${from+i+1}</span><span>${esc(r.n)}</span><b>⚡ ${r.xp}</b></button>`).join('');
}
// Mismos 3 desafíos del día que en la pantalla Desafíos (versión compacta).
export function renderQuests(){
  $('quests').innerHTML='<h3>Desafíos del día</h3>'+todaysQuests().map(q=>`<div class="q1"><span class="ic">${q.icon}</span><div>${esc(q.text)}${q.done?' ✓':''}<div class="bar"><i style="width:${q.v/q.n*100}%${q.done?';background:var(--g)':''}"></i></div></div></div>`).join('')+'<button class="q-more" data-view="challenges">VER TODOS</button>';
}
export function popStreak(){const f=$('fl');f.classList.add('pop');setTimeout(()=>f.classList.remove('pop'),700)}
