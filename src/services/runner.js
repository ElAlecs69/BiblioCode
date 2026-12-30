// Ejecuta código: JavaScript en un Worker del navegador, HTML sin scripts y el resto mediante el proxy local.
import {LANGUAGES} from './languages.js';
const URL_RUN='http://127.0.0.1:2001/run';
function runBrowser(code,stdin=''){
  return new Promise(res=>{
    const src=`const out=[];console.log=(...a)=>{if(out.length<500)out.push(a.map(String).join(' '))};
onmessage=e=>{try{new Function('entrada',e.data[0])(e.data[1]);postMessage({out:out.join('\\n'),err:''})}catch(x){postMessage({out:out.join('\\n'),err:String(x)})}};`;
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'})),w=new Worker(url);
    const end=r=>{clearTimeout(t);w.terminate();URL.revokeObjectURL(url);res(r)};
    const t=setTimeout(()=>end({out:'',err:'Se superaron 3 segundos.'}),3000);
    w.onmessage=e=>end(e.data);w.onerror=e=>end({out:'',err:e.message});w.postMessage([code,stdin]);
  });
}
export async function runCode(id,code,stdin){
  const lang=LANGUAGES[id][1];
  if(lang==='browser')return runBrowser(code,stdin);
  if(lang==='html'){const d=new DOMParser().parseFromString(code,'text/html');d.querySelectorAll('script,style').forEach(n=>n.remove());return {out:d.body.textContent.split('\n').map(x=>x.trim()).filter(Boolean).join('\n'),err:''}}
  try{
    const r=await fetch(URL_RUN,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({language:lang,code,stdin})});
    const j=await r.json();
    return r.ok?j:{out:'',err:j.error||'No se pudo ejecutar.'};
  }catch{return {out:'',err:'El ejecutor local no responde. Sigue los pasos de runner/README.md.'}}
}
