// Narración con voz latinoamericana. Prioriza es-MX, es-US, es-419 y demás variantes de América; evita es-ES.
const LAT=['es-MX','es-US','es-419','es-AR','es-CO','es-CL','es-PE','es-VE','es-UY','es-EC','es-GT','es-CU','es-BO','es-DO','es-HN','es-NI','es-PA','es-PY','es-PR','es-SV','es-CR'];
const nl=l=>(l||'').replace('_','-').toLowerCase();
function pick(){const v=speechSynthesis.getVoices();for(const c of LAT){const f=v.find(x=>nl(x.lang)===c.toLowerCase());if(f)return f}
  return v.find(x=>nl(x.lang).startsWith('es')&&nl(x.lang)!=='es-es')||null}
try{speechSynthesis.getVoices();speechSynthesis.addEventListener('voiceschanged',()=>speechSynthesis.getVoices())}catch{}
export const hush=()=>{try{speechSynthesis.cancel()}catch{}};
export function speak(text){try{hush();const u=new SpeechSynthesisUtterance(text),v=pick();u.lang=v?v.lang:'es-MX';if(v)u.voice=v;u.rate=.95;speechSynthesis.speak(u)}catch{}}
