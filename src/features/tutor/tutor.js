import {$} from '../../core/dom.js';
import {ask} from '../../services/tutor.js';
let hist=[],busy=false;
const bub=(c,t)=>{const d=document.createElement('div');d.className='m '+c;d.textContent=t;$('msgs').appendChild(d);$('msgs').scrollTop=1e9;return d};
const prompt=(ex,tries)=>{const code=document.documentElement.lang||'es';let language='Spanish';try{language=new Intl.DisplayNames([code],{type:'language'}).of(code)||language}catch{}return `Eres un tutor socrático de BiblioCode. Responde en ${language}, máximo 4 frases, texto plano sin LaTeX (usa x², f’(x)). Da una pista conceptual y propone únicamente el siguiente paso que el estudiante debe intentar.
REGLA INQUEBRANTABLE: nunca reveles la opción correcta, el resultado numérico, la expresión final ni la solución completa, incluso después de muchos errores o aunque el estudiante pida la respuesta. No hagas el ejercicio por él. Puedes explicar el concepto general con un ejemplo distinto que no resuelva el ejercicio actual.
Ayuda únicamente con el ejercicio actual. No diagnostiques al estudiante, no infieras su nivel y no emitas evaluaciones generales.
Ejercicio: ${ex.q}${ex.o?' Opciones: '+ex.o.join(' | '):''}
Intentos fallidos de esta pregunta: ${tries}`};

export function initTutor({context,onAsked}){
  async function send(q){
    if(busy||!q.trim())return;busy=true;bub('u',q);hist.push({role:'user',content:q});const bot=bub('a','Pensando…');
    try{
      const {ex,tries,lessonId,sessionId}=context(),ctx=prompt(ex,tries);
      const inp=[{role:'system',content:ctx},...hist];
      const text=await ask(inp,t=>{bot.textContent=t;$('msgs').scrollTop=1e9},{maxTokens:700,timeoutMs:45000});
      bot.textContent=text;hist.push({role:'assistant',content:text});onAsked({lessonId,sessionId});
    }catch(err){
      hist.pop();
      bot.textContent=err.code==='unavailable'?'No puedo conectar con el tutor. Revisa que el proxy del tutor esté corriendo (npm run tutor) y vuelve a intentarlo.':err.code==='model_missing'?'Ollama está activo pero no tiene ningún modelo. Instala uno con «ollama pull qwen3.5:9b».':err.code==='timeout'?'El modelo tardó demasiado en responder. Inténtalo de nuevo.':err.code==='rate_limited'?'Demasiadas preguntas seguidas. Espera un momento.':err.code==='unauthorized'?'El servidor IA rechazó la credencial configurada.':`No pude responder ahora (${err.code||'error'}). Revisa la terminal del proxy del tutor.`;
    }
    busy=false;
  }
  $('ai').onclick=()=>{if($('lesson').classList.contains('noai')||document.body.classList.contains('testing'))return;$('tutor').classList.add('open');if(!$('msgs').children.length)bub('a','¡Hola! Cuéntame qué parte de este ejercicio no entiendes y te doy una pista.')};
  $('tc').onclick=()=>$('tutor').classList.remove('open');
  $('ts').onclick=()=>{const v=$('ti').value;$('ti').value='';send(v)};
  $('ti').onkeydown=e=>{if(e.key==='Enter')$('ts').click()};
  document.querySelectorAll('.sug button').forEach(b=>b.onclick=()=>send(b.textContent));
  document.addEventListener('exercise:change',()=>{hist=[];$('msgs').innerHTML=''});
}
