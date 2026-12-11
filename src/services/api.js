// Cliente del API de BiblioCode. La sesión viaja en una cookie HttpOnly (el JavaScript nunca ve el token).
import {config} from '../config.js';
export class ApiError extends Error{
  constructor(status,code,message,extra){super(message);this.status=status;this.code=code;this.extra=extra}
}
const base=()=>String(config.api?.baseUrl||'').replace(/\/$/,'');
export async function api(method,path,body,opts={}){
  let r;
  try{r=await fetch(base()+path,{method,credentials:'include',keepalive:!!opts.keepalive,headers:body!==undefined?{'Content-Type':'application/json'}:{},body:body!==undefined?JSON.stringify(body):undefined})}
  catch{throw new ApiError(0,'network','No hay conexión con el servidor.')}
  const j=await r.json().catch(()=>null);
  if(!r.ok){
    const e=j?.error||{};
    if(r.status===401&&!opts.quiet401)window.dispatchEvent(new CustomEvent('bc:unauthorized'));
    throw new ApiError(r.status,e.code||'error',e.message||`Error ${r.status}`,e);
  }
  return j;
}
api.get=(p,o)=>api('GET',p,undefined,o);
api.post=(p,b={},o)=>api('POST',p,b,o);
api.put=(p,b={},o)=>api('PUT',p,b,o);
api.patch=(p,b,o)=>api('PATCH',p,b,o);
api.del=(p,b,o)=>api('DELETE',p,b,o);
