// Secretos escondidos en los mundos (kind:'egg'): la primera vez que se abre cada uno da 💎, un aviso y progreso en los logros de exploración.
import {st,save,addGems} from '../core/store.js';
import {evaluate} from '../features/achievements/engine.js';
import {toast} from '../ui/toast.js';
import {secretDiscovery,secretGemReward} from '../wasm/client-logic.js';
export const SECRET_GEMS=secretGemReward();
export const secretsFound=()=>secretDiscovery({eggs:st.eggs}).count;
// Devuelve true solo la primera vez que se descubre ese secreto (se identifica por el nombre de su globo de texto).
export function findSecret(l){
  if(!secretDiscovery({landmark:l,eggs:st.eggs}).eligible)return false;
  st.eggs??={};
  st.eggs[l.talk.n]=Date.now();addGems(SECRET_GEMS);save();
  try{toast({icon:'🕵️',kicker:'SECRETO DESCUBIERTO',title:l.talk.n,text:`+${SECRET_GEMS} 💎 · ${secretsFound()} encontrados`,color:'#ffd23f'})}catch{}
  try{evaluate({ev:'secret'})}catch{}
  return true;
}
