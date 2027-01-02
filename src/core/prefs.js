// Preferencias: normalización y combinación en Rust/WASM; aquí solo quedan adaptadores del navegador.
import {st,save} from './store.js';
import {config} from '../config.js';
import {setMute} from './audio.js';
import {preferredLanguage,applyLanguage} from '../i18n/i18n.js';
import {music} from './music.js';
import {normalizePreferences,mergePreferences} from '../wasm/client-logic.js';

const D0={...config.tutor};
const defaults=()=>({
  defaultLanguage:preferredLanguage(),
  defaultTranslationUrl:config.translation?.baseUrl||''
});

export const P=()=>normalizePreferences({
  saved:{...st.pref,lang:preferredLanguage(st.pref?.lang||preferredLanguage())},
  ...defaults()
});

export function applyPrefs(){
  const p=P(),r=document.documentElement;
  setMute(!p.sfx);
  music.enable(p.music);
  r.classList.toggle('no-anim',!p.anim);
  if(p.theme==='auto')r.removeAttribute('data-theme');
  else r.dataset.theme=p.theme;
  document.getElementById('ai')?.classList.toggle('hide',!p.ai);
  Object.assign(config.tutor,{
    baseUrl:(p.url||D0.baseUrl).replace(/\/$/,''),
    model:p.model||D0.model,
    apiKey:p.key||D0.apiKey
  });
  applyLanguage(p.lang||preferredLanguage(),{
    endpoint:p.translationUrl||config.translation?.baseUrl||'/api/translation',
    persist:true
  });
  const muteButton=document.getElementById('mute');
  if(muteButton)muteButton.textContent=(p.sfx?'🔊':'🔇')+' SONIDO';
}

export function setPref(option,value){
  const current=P();
  const patch=typeof option==='string'?{[option]:value}:option;
  st.pref=mergePreferences({
    current,
    patch,
    ...defaults()
  });
  if(typeof option==='string'&&option==='lang'){
    try{localStorage.setItem('bc_lang',String(value))}catch{}
  }
  save();
  applyPrefs();
}
