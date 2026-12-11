import {st} from '../../core/store.js';
import {P,setPref} from '../../core/prefs.js';
import {config} from '../../config.js';
import {toast} from '../../ui/toast.js';
import {storeKey,getSession,logout} from '../auth/session.js';
import {api} from '../../services/api.js';
import {mountLanguagePicker,languageCount,languageRecord} from '../../i18n/language-picker.js';
import {preferredLanguage,getBuiltinLanguages,hasBuiltinLanguage} from '../../i18n/i18n.js';
import {prefetchExerciseTranslations} from '../../i18n/lesson-content.js';
const KEY=storeKey();
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const sw=(k,t,d)=>`<div class="opt"><div><b>${t}</b><small>${d}</small></div><button class="tg${P()[k]?' on':''}" role="switch" aria-checked="${!!P()[k]}" aria-label="${t}" data-sw="${k}"><i></i></button></div>`;
let armed=0;
export function renderSettings(root){
  const p=P();
  root.innerHTML=`<h1 class="ph">Preferencias</h1>
<h2 class="sh">Idioma de la interfaz</h2><div class="language-settings"><div id="settings-language-picker"></div><p class="mu note">Catálogo de ${languageCount.toLocaleString()} registros ISO 639-3. Esta cifra identifica lenguas y variantes catalogadas; no significa que haya 7,910 traducciones. La traducción automática usa un servicio en línea gratuito que admite unas 130 lenguas; la calidad varía según el idioma.</p></div>
<h2 class="sh">Traducción automática</h2><label class="fld">Dirección del servicio de traducción<input class="inp" id="trurl" value="${esc(p.translationUrl||config.translation?.baseUrl||'/api/translation')}" placeholder="/api/translation" autocomplete="url"></label><p class="mu note">Los textos se traducen en el servidor de BiblioCode con una API en línea gratuita y se guardan en una caché compartida: cada texto se traduce una sola vez para todos. No necesitas instalar nada. La selección de un idioma no garantiza que el servicio lo admita.</p><div class="srow2"><button class="big" data-act="translation-save">Guardar traducción</button><button class="pbtn" data-act="translation-test">Comprobar servicio e idiomas</button><button class="pbtn" data-act="translation-all">Traducir todas las lecciones</button><span id="trst" class="mu"></span></div>
<h2 class="sh">Experiencia en lecciones</h2>
${sw('sfx','Efectos de sonido','Sonidos al acertar, fallar y abrir cofres.')}${sw('music','Música de fondo','Música tranquila en las lecciones y música de jefe en los jefes finales.')}${sw('anim','Animaciones','Confeti y movimiento. Apágalo si prefieres una interfaz más quieta.')}
${sw('msg','Mensajes de motivación','Felicitaciones como «¡Excelente!» al responder bien.')}${sw('ai','Botón de Tutor IA','Muestra el botón del tutor dentro de las lecciones.')}
<h2 class="sh">Apariencia</h2><label class="sl2"><b>Modo oscuro</b><select id="theme"><option value="auto">PREDETERMINADO</option><option value="dark">OSCURO</option><option value="light">CLARO</option></select></label>
<h2 class="sh">Tutor IA local (Ollama / API compatible con OpenAI)</h2>
<label class="fld">Dirección local o endpoint compatible<input class="inp" id="tu" value="${esc(config.tutor.baseUrl)}" autocomplete="off"></label>
<label class="fld">Modelo<input class="inp" id="tm" value="${esc(config.tutor.model)}" autocomplete="off"></label>
<label class="fld">Clave API personal (opcional)<input class="inp" id="tk" type="password" value="${esc(p.key)}" autocomplete="off"></label><p class="mu note">La clave es opcional y se guarda únicamente en este navegador. Para el modo local habitual, deja este campo vacío y ejecuta Ollama en este mismo equipo.</p>
<div class="srow2"><button class="big" data-act="tutor">Guardar</button><button class="pbtn" data-act="test">Probar conexión</button><span id="tst" class="mu"></span></div>
<h2 class="sh">Tus datos</h2><p class="mu note">Todo se guarda en este navegador. Exporta una copia para cambiar de dispositivo.</p>
<div class="srow2"><button class="pbtn" data-act="export">Exportar progreso</button><button class="pbtn" data-act="import">Importar</button><input type="file" id="imp" accept="application/json" hidden></div>
<div class="srow2"><button class="pbtn danger" data-act="reset">${armed?'¿SEGURO? TOCA DE NUEVO':'REINICIAR PROGRESO'}</button></div>
<h2 class="sh">Cuenta</h2><p class="mu note">${getSession()?.provider==='guest'?'Estás como invitado.':'Sesión de <b>'+esc(getSession()?.name||'')+'</b>'+(getSession()?.email?' ('+esc(getSession().email)+')':'')+'.'}</p><div class="srow2"><button class="pbtn" data-act="logout">CERRAR SESIÓN</button>${getSession()?.provider==='guest'?'':'<button class="pbtn danger" data-act="delete-account">BORRAR MI CUENTA</button>'}</div><div class="links"><button data-view="profile">Perfil</button><button data-view="achievements">Logros</button><button data-view="shop">Tienda</button><button data-view="leagues">Ligas</button></div>`;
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
