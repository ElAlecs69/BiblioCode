import test from 'node:test';
import assert from 'node:assert/strict';
import {config} from './src/config.js';
import {ask} from './src/services/tutor.js';

const originalFetch=globalThis.fetch;

test('el cliente IA envía el modelo configurado al endpoint OpenAI-compatible',async()=>{
  let request;
  config.tutor={baseUrl:'http://127.0.0.1:11434/v1',model:'qwen3.5:9b',apiKey:''};
  globalThis.fetch=async(url,options)=>{
    request={url,options};
    return new Response(JSON.stringify({choices:[{message:{content:'Plan de repaso personalizado.'}}]}),{status:200,headers:{'Content-Type':'application/json'}});
  };
  try{
    const answer=await ask([{role:'user',content:'Analiza mis estadísticas.'}]);
    assert.equal(answer,'Plan de repaso personalizado.');
    assert.equal(request.url,'http://127.0.0.1:11434/v1/chat/completions');
    const body=JSON.parse(request.options.body);
    assert.equal(body.model,'qwen3.5:9b');assert.equal(body.max_tokens,700);
  }finally{globalThis.fetch=originalFetch}
});

test('el cliente detecta cuando el modelo excede el tiempo máximo',async()=>{
  globalThis.fetch=(_url,{signal})=>new Promise((_,reject)=>{
    if(signal.aborted){const e=new Error('aborted');e.name='AbortError';reject(e);return}
    signal.addEventListener('abort',()=>{const e=new Error('aborted');e.name='AbortError';reject(e)},{once:true});
  });
  try{await assert.rejects(ask([{role:'user',content:'hola'}],()=>{},{timeoutMs:5}),e=>e.code==='timeout')}
  finally{globalThis.fetch=originalFetch}
});
