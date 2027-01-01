import {st} from '../../core/store.js';
import {P,setPref} from '../../core/prefs.js';
import {config} from '../../config.js';
import {toast} from '../../ui/toast.js';
import {storeKey,getSession,logout} from '../auth/session.js';
import {api} from '../../services/api.js';
import {mountLanguagePicker,languageCount,languageRecord} from '../../i18n/language-picker.js';
import {preferredLanguage,hasBuiltinLanguage} from '../../i18n/i18n.js';
import {prefetchExerciseTranslations} from '../../i18n/lesson-content.js';
import {renderSettings as renderSettingsHtml} from '../../wasm/client-logic.js';
const KEY=storeKey();
let armed=0;
export function renderSettings(root){
  const p=P();
  const session=getSession();
  root.innerHTML=renderSettingsHtml({
    languageCount:languageCount.toLocaleString(),
    translationUrl:p.translationUrl||config.translation?.baseUrl||'/api/translation',
    switches:p,
    tutorUrl:config.tutor.baseUrl,
    tutorModel:config.tutor.model,
    key:p.key,
    resetArmed:!!armed,
    guest:session?.provider==='guest',
    name:session?.name||'',
    email:session?.email||''
  });
  root.querySelector('#theme').value=p.theme;
  const again=()=>renderSettings(root),$=s=>root.querySelector(s);
  mountLanguagePicker($('#settings-language-picker'),{value:p.lang||preferredLanguage(),onChange:item=>{setPref('lang',item.code);toast({icon:'🌐',kicker:'IDIOMA',title:item.name,text:hasBuiltinLanguage(item.code)||p.translationUrl||config.translation?.baseUrl?'Idioma actualizado. El contenido se traduce con el servicio de traducción en línea cuando esta lengua está admitida.':'Idioma seleccionado.'})}});
  root.querySelector('#theme').onchange=e=>setPref('theme',e.target.value);
  $('#imp').onchange=async e=>{
    try{const o=JSON.parse(await e.target.files[0].text());if(!o||typeof o!=='object'||typeof o.xp!=='number')throw 0;
      localStorage.setItem(KEY,JSON.stringify(o));location.reload()}
    catch{toast({icon:'⚠️',kicker:'IMPORTAR',title:'Archivo no válido',text:'Usa un archivo exportado desde BiblioCode.'})}
  };
  root.onclick=async e=>{
    const t=e.target.closest('[data-sw],[data-act]');if(!t)return;
    if(t.dataset.sw){setPref(t.dataset.sw,P()[t.dataset.sw]?0:1);return again()}
    const a=t.dataset.act;
    if(a==='tutor'){setPref({url:$('#tu').value.trim(),model:$('#tm').value.trim(),key:$('#tk').value.trim()});toast({icon:'🤖',kicker:'TUTOR IA',title:'Configuración guardada'})}
    else if(a==='translation-save'){setPref({translationUrl:$('#trurl').value.trim()});toast({icon:'🌐',kicker:'TRADUCCIÓN',title:'Configuración guardada'})}
    else if(a==='translation-test'){const s=$('#trst');s.textContent='Comprobando servicio…';try{const base=($('#trurl').value.trim()||config.translation?.baseUrl||'/api/translation').replace(/\/$/,'');const health=await fetch(base+'/healthz',{headers:{Accept:'application/json'}});if(!health.ok)throw new Error(`Health check HTTP ${health.status}`);const status=await health.json();if(status.status==='error')throw new Error(status.error||'El servidor no tiene traducción configurada.');const r=await fetch(base+'/languages',{headers:{Accept:'application/json'}});if(!r.ok)throw new Error(`Consulta de idiomas HTTP ${r.status}`);const d=await r.json(),current=languageRecord(P().lang),codes=new Set(d.codes||[]),supported=d.all||(current&&(codes.has(current.code)||codes.has(current.code3)));s.textContent=`✅ Servicio activo (${(status.providers||[]).map(x=>x.name+(x.cooling?' en pausa':'')).join(', ')}). ${d.all?'Sin filtro de idiomas.':d.count+' idiomas admitidos.'} ${current?(supported?`Admite ${current.name}.`:`No admite ${current.name} todavía.`):''}`}catch(x){s.textContent='❌ '+(x instanceof TypeError?'No se pudo conectar con el servidor de BiblioCode.':x.message)}}
    else if(a==='translation-all'){
      const s=$('#trst'),lang=P().lang;
      if(lang==='es'){s.textContent='Elige primero un idioma distinto de español.';return}
      s.textContent='Cargando las lecciones…';
      try{
        await Promise.all(['exercises-calc','exercises-ing','bosses','advanced-challenges'].map(m=>import('../../data/'+m+'.js')));
        const {lessons}=await import('../../data/exercises.js');
        const r=await prefetchExerciseTranslations(Object.values(lessons).flat(),{onProgress:(d,t)=>{s.textContent=`Traduciendo lecciones… ${d}/${t}`}});
        s.textContent=r.stopped==='unsupported'?'❌ El modelo no admite este idioma.':r.stopped?`❌ El servicio dejó de responder (${r.done}/${r.total}). Pulsa «Comprobar servicio» y reintenta; lo ya traducido se conserva.`:`✅ ${r.total?r.total+' textos traducidos.':'Todo ya estaba traducido.'}`
      }catch(x){s.textContent='❌ '+x.message}
    }
    else if(a==='test'){const s=$('#tst');s.textContent='Probando…';
      try{const r=await fetch($('#tu').value.trim().replace(/\/$/,'')+'/models');s.textContent=r.ok?'✅ Conectado':'❌ Respondió '+r.status}catch{s.textContent='❌ No se pudo conectar'}}
    else if(a==='export'){const data=JSON.parse(JSON.stringify(st));if(data.pref)data.pref.key='';const l=document.createElement('a');l.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));l.download='bibliocode-progreso.json';l.click();setTimeout(()=>URL.revokeObjectURL(l.href),1e3)}
    else if(a==='import')$('#imp').click();
    else if(a==='logout')logout();
    else if(a==='delete-account'){if(!confirm('¿Borrar tu cuenta? Se eliminan tu perfil, EXP, amigos, clan y progreso. Esto no se puede deshacer.'))return;try{await api.del('/api/me',{confirm:'DELETE'});[...Object.keys(localStorage)].filter(k=>/^(cq2_|bc_)/.test(k)).forEach(k=>localStorage.removeItem(k));location.reload()}catch(x){toast({icon:'⚠️',kicker:'CUENTA',title:'No se pudo borrar',text:x.message})}}
    else if(a==='reset'){if(!armed){armed=1;setTimeout(()=>{armed=0;if(root.querySelector('[data-act=reset]'))again()},4000);again()}else{localStorage.removeItem(KEY);location.reload()}}
  };
}
