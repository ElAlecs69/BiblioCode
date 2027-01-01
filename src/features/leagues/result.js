// Aviso al terminar un ciclo de liga: ascenso, mantenimiento o descenso.
import {st,save} from '../../core/store.js';
import {LEAGUES} from '../../data/leagues.js';
import {badge} from './badges.js';
import {bullSvg} from '../../ui/mascot.js';
import {sfx} from '../../core/audio.js';
import {confetti} from '../../ui/effects.js';
import {api} from '../../services/api.js';
import {leagueResultPresentation,renderLeagueResult} from '../../wasm/client-logic.js';
export function showLeagueResult(){
  const r=st.lres;if(!r||document.getElementById('lres'))return;
  const view=leagueResultPresentation(r),cur=view.leagueIndex;
  const d=document.createElement('div');d.id='lres';d.className='ovl';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  d.innerHTML=renderLeagueResult({
    bullHtml:bullSvg(view.up?'happy':view.down?'worried':'talk',110,100),
    badgeHtml:badge(LEAGUES[cur],cur,110),title:view.title,text:view.text
  });
  document.body.appendChild(d);view.up?(sfx.win(),confetti()):sfx.tap?.();
  d.querySelector('button').onclick=()=>{d.remove();const c=st.lres?.cycle;st.lres=null;save();if(c!=null)api.post('/api/league/ack',{cycle:c}).catch(()=>{})};
}
