import {$} from '../../core/dom.js';
import {st,infinite} from '../../core/store.js';
import {course} from '../../data/course.js';
import {badge} from '../leagues/badges.js';
import {standing} from '../leagues/standing.js';
import {rankings} from '../leagues/leagues.js';
import {levelOf,scoreOf} from '../score/score.js';
import {todaysQuests} from '../challenges/engine.js';
import {renderStats as renderStatsHtml,renderQuests as renderQuestsHtml,renderLeague as renderLeagueHtml} from '../../wasm/client-logic.js';
export function renderStats(){
  $('stats').innerHTML=renderStatsHtml({
    badge:course.badge,
    level:levelOf(scoreOf(course.id)).lvl,
    streak:st.s,
    gems:st.g,
    hp:st.hp,
    infinite:infinite()
  });
}
export function renderLeague(){
  const s=standing(),rows=rankings(),me=rows.findIndex(r=>r.me),from=Math.max(0,Math.min(me-2,rows.length-5));
  $('league').innerHTML=renderLeagueHtml({
    badgeHtml:badge(s.league,s.i,34),
    league:s.league.name,
    division:s.div,
    from,
    rows:rows.slice(from,from+5)
  });
}
// Mismos 3 desafíos del día que en la pantalla Desafíos (versión compacta).
export function renderQuests(){
  $('quests').innerHTML=renderQuestsHtml(todaysQuests());
}
export function popStreak(){const f=$('fl');f.classList.add('pop');setTimeout(()=>f.classList.remove('pop'),700)}
