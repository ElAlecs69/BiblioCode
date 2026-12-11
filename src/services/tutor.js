import {config} from '../config.js';
const fail=(code)=>Object.assign(new Error(code),{code});

// Cliente OpenAI-compatible para Ollama local o un proxy privado de producción.
let resolved=null; // modelo realmente instalado en el servidor (si el configurado no existe)
const base=()=>config.tutor.baseUrl.replace(/\/$/,'');
const headers=()=>({'Content-Type':'application/json',...(config.tutor.apiKey?{Authorization:'Bearer '+config.tutor.apiKey}:{})});
// Pregunta al servidor qué modelos tiene y elige el configurado o, si no está, el primero que sirva para chat.
async function pickModel(signal){
  const r=await fetch(base()+'/models',{headers:headers(),signal});if(!r.ok)throw fail('error');
  const ids=((await r.json()).data||[]).map(m=>m.id).filter(id=>id&&!/embed/i.test(id));
  if(!ids.length)throw fail('model_missing');
  const want=config.tutor.model,pre=want.split(':')[0];
  return ids.find(i=>i===want)||ids.find(i=>i.startsWith(pre))||ids[0];
}
const clean=t=>String(t||'').replace(/<think>[\s\S]*?<\/think>/gi,'').trim();

export async function ask(messages,onText=()=>{},{maxTokens=700,temperature=.3,timeoutMs=120000}={}){
  const {baseUrl,model}=config.tutor;
  if(!baseUrl||!model)throw fail('not_configured');
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  const send=m=>fetch(base()+'/chat/completions',{method:'POST',headers:headers(),
    // reasoning_effort:'none' evita que los modelos con «pensamiento» gasten los tokens razonando y devuelvan texto vacío.
    body:JSON.stringify({model:m,messages,temperature,max_tokens:maxTokens,reasoning_effort:'none'}),signal:controller.signal});
  let response;
  try{
    response=await send(resolved||model);
    if(response.status===404){resolved=await pickModel(controller.signal);response=await send(resolved)}
  }catch(error){
    if(error?.code)throw error;
    throw fail(error?.name==='AbortError'?'timeout':'unavailable');
  }finally{clearTimeout(timer)}
  if(response.status===429)throw fail('rate_limited');
  if(response.status===401||response.status===403)throw fail('unauthorized');
  if(!response.ok)throw fail('http_'+response.status);
  let data;try{data=await response.json()}catch{throw fail('invalid_response')}
  let text=clean(data.choices?.[0]?.message?.content);
  if(!text)throw fail('empty_response');
  // El modelo se quedó sin tokens: se marca para que no parezca una respuesta completa.
  if(['length','max_tokens'].includes(data.choices?.[0]?.finish_reason))text+=' […]';
  onText(text);return text;
}
