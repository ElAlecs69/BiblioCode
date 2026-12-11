// Preferencias del usuario (st.pref) y su aplicación a la app. Se llama al arrancar y tras cada cambio.
import {st,save} from './store.js';
import {config} from '../config.js';
import {setMute} from './audio.js';
import {preferredLanguage,applyLanguage} from '../i18n/i18n.js';
import {music} from './music.js';
const DEF={sfx:1,music:1,anim:1,msg:1,ai:1,theme:'auto',url:'',model:'',key:'',lang:preferredLanguage(),translationUrl:config.translation?.baseUrl||''};
const D0={...config.tutor};
export const P=()=>({...DEF,...st.pref,lang:preferredLanguage(st.pref?.lang||DEF.lang)});
export function applyPrefs(){
  const p=P(),r=document.documentElement;
  setMute(!p.sfx);music.enable(p.music);r.classList.toggle('no-anim',!p.anim);
  if(p.theme==='auto')r.removeAttribute('data-theme');else r.dataset.theme=p.theme;
  document.getElementById('ai')?.classList.toggle('hide',!p.ai);
  Object.assign(config.tutor,{baseUrl:(p.url||D0.baseUrl).replace(/\/$/,''),model:p.model||D0.model,apiKey:p.key||D0.apiKey});
  applyLanguage(p.lang||preferredLanguage(),{endpoint:p.translationUrl||config.translation?.baseUrl||'/api/translation',persist:true});
  const m=document.getElementById('mute');if(m)m.textContent=(p.sfx?'🔊':'🔇')+' SONIDO';
}
export function setPref(o,v){st.pref={...P(),...(typeof o==='string'?{[o]:v}:o)};if(typeof o==='string'&&o==='lang'){try{localStorage.setItem('bc_lang',String(v))}catch{}}save();applyPrefs()}
