import {$} from './core/dom.js';
import {st,save,rollover} from './core/store.js';
import {sfx,isMuted} from './core/audio.js';
import {music} from './core/music.js';
import {course,courses,setCourse} from './data/course.js';
import {playIntro} from './features/intro/intro.js';
import {DIFFS} from './data/achievements.js';
import {MONTHS} from './data/challenges.js';
import {renderBanner} from './features/header/header.js';
import {updatePath} from './features/path/path.js';
import {renderStats,renderLeague,renderQuests,popStreak} from './features/sidebar/sidebar.js';
import {renderPractice} from './features/practice/practice.js';
import {renderLeagues,focusLeague} from './features/leagues/leagues.js';
import {myId} from './services/social.js';
import {isGuest} from './features/auth/session.js';
import {startSync} from './services/account.js';
import {startXpSync} from './services/xp-sync.js';
import {startWarSync} from './services/clan-extras.js';
import {settleLeague} from './features/leagues/cycle.js';
import {showLeagueResult} from './features/leagues/result.js';
import {renderChallenges,tickTime} from './features/challenges/challenges.js';
import {renderAchievements} from './features/achievements/achievements.js';
import {renderProfile} from './features/profile/profile.js';
import {renderClans,openClan} from './features/clans/clans.js';
import {renderPlayer,openPlayer} from './features/social/player.js';
import {renderShop,tickShop} from './features/shop/shop.js';
import {renderSettings} from './features/settings/settings.js';
import {applyPrefs,setPref} from './core/prefs.js';
import {renderGuide} from './features/guide/guide.js';
import {claim,claimable} from './features/challenges/engine.js';
import {face} from './features/achievements/faces.js';
import {medal} from './features/challenges/art.js';
import {track} from './features/progress/track.js';
import {initLesson,openLesson,context} from './features/lesson/lesson.js';
import {initTutor} from './features/tutor/tutor.js';
import {recordHint} from './services/learning-analytics.js';
import {floatText} from './ui/effects.js';
import {toast} from './ui/toast.js';
import {startOnboarding} from './features/onboarding/onboarding.js';
import {getSession} from './features/auth/session.js';
import {skipToSection} from './features/test/skip.js';
import {showScore} from './features/score/anim.js';
import {initHeaderPops} from './features/header/pop.js';

let lastTranslationWarning=0;
window.addEventListener('i18n:unavailable',e=>{
  if(Date.now()-lastTranslationWarning<60000)return;lastTranslationWarning=Date.now();
  toast({icon:'🌐',kicker:'TRADUCCIÓN',title:'No se pudo conectar el traductor',text:'La aplicación sigue funcionando con el idioma de respaldo. Revisa el endpoint en Ajustes.'});
});
// Indicador fijo del estado del traductor: así se sabe si «no traduce» porque el modelo aún carga o porque el servicio está caído.
window.addEventListener('i18n:service',e=>{
  let pill=document.getElementById('tr-pill');
  const st=e.detail?.status,msg={loading:'🌐 Traductor: cargando el modelo… (la primera vez tarda varios minutos)',down:'🌐 Traductor: sin conexión con el servicio local',error:'🌐 Traductor: el modelo no pudo cargarse (revisa los registros del contenedor)'}[st];
  if(!msg){pill?.remove();return}
  if(!pill){pill=document.createElement('div');pill.id='tr-pill';pill.setAttribute('role','status');pill.style.cssText='position:fixed;left:12px;bottom:12px;z-index:9999;max-width:min(92vw,420px);padding:8px 12px;border-radius:12px;background:#1f2933;color:#fff;border:2px solid #ffc800;font:700 13px Nunito,sans-serif;box-shadow:0 4px 14px #0006';document.body.appendChild(pill)}
  pill.textContent=msg;
});
window.addEventListener('i18n:translationerror',e=>{
  if(Date.now()-lastTranslationWarning<60000)return;lastTranslationWarning=Date.now();
  const unsupported=!!e.detail?.unsupported;
  if(e.detail?.loading){toast({icon:'🌐',kicker:'TRADUCCIÓN',title:'Traducción en preparación',text:'El servicio de traducción está arrancando. La traducción aparecerá sola en unos segundos.'});return}
  toast({icon:'🌐',kicker:'TRADUCCIÓN',title:unsupported?'Idioma no admitido':'Traducción en pausa',text:unsupported?'El servicio de traducción no incluye este idioma. El resto de BiblioCode sigue funcionando.':'BiblioCode conservará el texto y volverá a intentar traducirlo automáticamente.'});
});

const VIEWS=['learn','practice','leagues','challenges','achievements','profile','clans','player','shop','settings','guide'];
let backTo='leagues';   // de dónde se abrió el perfil de otra persona (para el botón Volver)
const view=()=>$('app').dataset.view||'learn';
// Puntos rojos del menú: cofres por abrir y logros nuevos desde la última visita a Logros.
const badges=()=>{
  $('dot-ch').classList.toggle('hide',!claimable());
  $('dot-ac').classList.toggle('hide',view()==='achievements'||!Object.values(st.ach).some(t=>t>(st.aseen||0)));
};
function renderCurrentView(v,{fresh=false}={}){
  // Renderizar solo la pantalla visible evita reconstruir rankings, perfiles,
  // clanes y tiendas ocultos cada vez que cambia el progreso.
  if(v==='learn')updatePath($('path'),course.units,{onStart:start,onUnit:renderBanner,onIntro:(u,n,after)=>playIntro(u,n,()=>{refresh();after?.()}),onSkip:skipWith});
  else if(v==='practice')renderPractice($('view-practice'),start);
  else if(v==='leagues'){renderLeagues($('view-leagues'));focusLeague($('view-leagues'))}
  else if(v==='challenges')renderChallenges($('view-challenges'));
  else if(v==='achievements'){renderAchievements($('view-achievements'),{fresh});if(fresh)save()}
  else if(v==='profile')renderProfile($('view-profile'),{onChange:refresh});
  else if(v==='clans')renderClans($('view-clans'),{onChange:refresh});
  else if(v==='player')renderPlayer($('view-player'),{onChange:refresh,onBack:()=>show(backTo)});
  else if(v==='shop')renderShop($('view-shop'),{onChange:refresh});
  else if(v==='settings')renderSettings($('view-settings'));
}
function show(v){
  document.querySelectorAll('.ni[data-view]').forEach(b=>b.classList.toggle('on',b.dataset.view===(v==='guide'?'learn':v==='player'?backTo:v)));
  VIEWS.forEach(k=>$('view-'+k).classList.toggle('hide',k!==v));
  $('app').dataset.view=v;
  renderCurrentView(v,{fresh:v==='achievements'});
  scrollTo(0,0);
  track.view(v);badges();
}
// Sin vidas solo se puede practicar (así se recuperan).
const start=(id,o)=>(!o?.practice&&!st.hp)?show('practice'):openLesson(id,o);
// «¿SALTAR AQUÍ?» (1.ª lección de cada sección): prueba previa; al aprobar, todo lo anterior queda hecho y el camino sigue en esa sección.
const skipWith=u=>skipToSection({course,unit:u,onDone:sc=>{refresh();if(sc){renderBanner(u);document.querySelector('.nw.cur')?.scrollIntoView({block:'center',behavior:'smooth'});if(sc.to>sc.from)showScore(sc)}}});
const refresh=()=>{
  renderStats();renderLeague();renderQuests();badges();
  renderCurrentView(view());
};

applyPrefs();
initHeaderPops({onCourse:full=>{if(!full){renderBanner(course.units[0]);scrollTo(0,0)}refresh()}});
renderBanner(course.units[0]);
initLesson({onClose:celebrate=>{refresh();if(celebrate)popStreak()}});
initTutor({context,onAsked:({lessonId,sessionId}={})=>{st.ai=1;recordHint({lessonId,sessionId,courseId:course.id});track.ask();refresh()}});

// Avisos de logros, desafíos y medalla mensual
document.addEventListener('ach:unlock',e=>{
  const l=e.detail;sfx.ach();
  l.slice(0,l.length>3?2:3).forEach(a=>toast({icon:face(a.d,44),color:DIFFS[a.d].c,kicker:a.secret?'LOGRO SECRETO':'LOGRO DESBLOQUEADO',title:a.name,text:`${a.desc} · +${DIFFS[a.d].gems} 💎`}));
  if(l.length>3)toast({icon:'🏆',kicker:'LOGROS DESBLOQUEADOS',title:`+${l.length-2} logros más`,text:'Mira todos en la sección Logros.'});
  renderStats();badges();
});
document.addEventListener('quest:done',()=>{sfx.chest();toast({icon:'🎁',kicker:'DESAFÍO DEL DÍA',title:'¡Desafío completado!',text:'Abre tu cofre en la sección Desafíos.',color:'#ffc800'});renderQuests();badges()});
document.addEventListener('month:done',()=>{const m=new Date().getMonth();toast({icon:medal(m,'done',46),kicker:'DESAFÍO MENSUAL',title:`¡Medalla de ${MONTHS[m]}!`,text:'+60 💎',color:'#ffc800',ms:4200})});

// Cofres de desafíos
$('view-challenges').addEventListener('click',e=>{
  const b=e.target.closest('[data-claim]');if(!b||b.disabled)return;
  const g=claim(+b.dataset.claim);if(!g)return;
  sfx.chest();floatText('+'+g+' 💎',b);track.claimed();refresh();
});
// Un solo manejador para todo button[data-view] (ojo: #app también tiene data-view y NO debe contar) (menú y enlaces generados dinámicamente)
document.addEventListener('click',e=>{const g=e.target.closest('[data-guide]');if(g){renderGuide($('view-guide'),course.units.find(u=>u.id===g.dataset.guide));show('guide')}});
// Tocar un nombre (ranking, clan, amigos…) abre su perfil; tocar un clan abre su ficha.
document.addEventListener('click',e=>{
  const p=e.target.closest('[data-player]');
  if(p){const id=p.dataset.player;if(id==='me'||id===myId())return show('profile');if(view()!=='player')backTo=view()==='learn'?'leagues':view();openPlayer(id);show('player');return}
  const c=e.target.closest('[data-clan]');if(c){openClan(c.dataset.clan);show('clans')}
});
// Tocar la insignia del curso (arriba a la derecha) cambia de curso.
document.addEventListener('click',e=>{const b=e.target.closest('button[data-view]');if(b)show(b.dataset.view)});
$('mute').onclick=()=>{setPref('sfx',isMuted()?1:0);track.mute();if(view()==='settings')renderSettings($('view-settings'))};
$('logo').onclick=()=>track.poke('logo');
document.addEventListener('click',e=>{if(e.target.closest('button'))sfx.tap()});

// Música relajada de fondo en el paisaje (fuera de las lecciones). Los navegadores exigen un primer toque/tecla para dejar sonar audio.
const startMusic=()=>{music.play('calm');removeEventListener('pointerdown',startMusic,true);removeEventListener('keydown',startMusic,true)};
addEventListener('pointerdown',startMusic,true);addEventListener('keydown',startMusic,true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)music.pause();else if($('qd').classList.contains('hide'))music.resume()});

// Ligas por ciclos de 5 días: al terminar uno se avisa si asciendes, te mantienes o desciendes.
document.addEventListener('league:result',()=>{refresh();showLeagueResult()});
settleLeague().then(()=>refresh());if(st.lres)showLeagueResult();
if(!isGuest()){startSync(()=>st);startXpSync();startWarSync()}   // progreso y EXP hacia el servidor
track.sync();            // pone al día desafíos y logros con el progreso ya guardado
refresh();
track.view('learn');
// Primera sesión: Toro hace la introducción. Las partidas que ya tenían progreso no la repiten.
if(!st.onb&&(st.xp>0||Object.keys(st.pl).length)){st.onb={done:1,legacy:1};save()}
if(!st.onb){const s=getSession();if(!st.me&&s?.name&&s.provider!=='guest'){st.me={name:s.name};save()}
  startOnboarding(()=>{renderBanner(course.units[0]);refresh();scrollTo(0,0)})}
// Pasada la medianoche cambian los desafíos del día (y a fin de mes, el desafío mensual).
setInterval(tickShop,1000);
setInterval(()=>{if(rollover()){track.sync();refresh()}settleLeague();tickTime()},30000);
