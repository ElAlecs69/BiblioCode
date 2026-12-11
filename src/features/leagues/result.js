// Aviso al terminar un ciclo de liga: ascenso, mantenimiento o descenso.
import {st,save} from '../../core/store.js';
import {LEAGUES} from '../../data/leagues.js';
import {badge} from './badges.js';
import {bullSvg} from '../../ui/mascot.js';
import {sfx} from '../../core/audio.js';
import {confetti} from '../../ui/effects.js';
import {api} from '../../services/api.js';
const nm=lv=>`${LEAGUES[Math.floor(lv/3)].name} ${['III','II','I'][lv%3]}`;
export function showLeagueResult(){
  const r=st.lres;if(!r||document.getElementById('lres'))return;
  const up=r.kind==='up',dn=r.kind==='down',cur=Math.floor(r.to/3);
  const title=up?'¡Ascendiste!':dn?'Descendiste':'Te mantienes',
    text=up?`Quedaste en el puesto ${r.rank}. Ahora estás en ${nm(r.to)}.`:dn?`Quedaste en el puesto ${r.rank}${r.missed?' y pasaste ciclos sin estudiar':''}. Ahora estás en ${nm(r.to)}. ¡Recupérala este ciclo!`:`Quedaste en el puesto ${r.rank}. Sigues en ${nm(r.to)}.`;
  const d=document.createElement('div');d.id='lres';d.className='ovl';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  d.innerHTML=`<div class="ovc"><div class="ovb">${bullSvg(up?'happy':dn?'worried':'talk',110,100)}</div><div class="ovbd">${badge(LEAGUES[cur],cur,110)}</div><h2>${title}</h2><p>${text}</p><small>Nuevo ciclo de 5 días: tu XP del ciclo vuelve a 0.</small><button class="big">Continuar</button></div>`;
  document.body.appendChild(d);up?(sfx.win(),confetti()):sfx.tap?.();
  d.querySelector('button').onclick=()=>{d.remove();const c=st.lres?.cycle;st.lres=null;save();if(c!=null)api.post('/api/league/ack',{cycle:c}).catch(()=>{})};
}
