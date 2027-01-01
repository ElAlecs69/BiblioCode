import {$} from '../../core/dom.js';
import {ask} from '../../services/tutor.js';
import {tutorErrorMessage,tutorPrompt} from '../../wasm/client-logic.js';
let hist=[],busy=false;
const bub=(c,t)=>{const d=document.createElement('div');d.className='m '+c;d.textContent=t;$('msgs').appendChild(d);$('msgs').scrollTop=1e9;return d};

export function initTutor({context,onAsked}){
  async function send(q){
    if(busy||!q.trim())return;busy=true;bub('u',q);hist.push({role:'user',content:q});const bot=bub('a','Pensando…');
    try{
      const {ex,tries,lessonId,sessionId}=context();
      const code=document.documentElement.lang||'es';let language='Spanish';
      try{language=new Intl.DisplayNames([code],{type:'language'}).of(code)||language}catch{}
      const ctx=tutorPrompt({exercise:ex,tries,language});
      const inp=[{role:'system',content:ctx},...hist];
      const text=await ask(inp,t=>{bot.textContent=t;$('msgs').scrollTop=1e9},{maxTokens:700,timeoutMs:45000});
      bot.textContent=text;hist.push({role:'assistant',content:text});onAsked({lessonId,sessionId});
    }catch(err){
      hist.pop();
      bot.textContent=tutorErrorMessage({code:err.code});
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
