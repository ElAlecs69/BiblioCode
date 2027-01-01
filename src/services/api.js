// Cliente del API de BiblioCode. La sesión viaja en una cookie HttpOnly (el JavaScript nunca ve el token).
import {config} from '../config.js';
import {normalizeApiResponse} from '../wasm/client-logic.js';
export class ApiError extends Error{
  constructor(status,code,message,extra){super(message);this.status=status;this.code=code;this.extra=extra}
}
const base=()=>String(config.api?.baseUrl||'').replace(/\/$/,'');
export async function api(method,path,body,opts={}){
  let r;
  try{r=await fetch(base()+path,{method,credentials:'include',keepalive:!!opts.keepalive,headers:body!==undefined?{'Content-Type':'application/json'}:{},body:body!==undefined?JSON.stringify(body):undefined})}
  catch{throw new ApiError(0,'network','No hay conexión con el servidor.')}
  const responseBody=await r.json().catch(()=>null);
  const decoded=normalizeApiResponse({
    status:r.status,ok:r.ok,body:responseBody,quiet401:!!opts.quiet401
  });
  if(!decoded.ok){
    if(decoded.unauthorized)window.dispatchEvent(new CustomEvent('bc:unauthorized'));
    const e=decoded.error;
    throw new ApiError(e.status,e.code,e.message,e.extra);
  }
  return decoded.data;
}
api.get=(p,o)=>api('GET',p,undefined,o);
api.post=(p,b={},o)=>api('POST',p,b,o);
api.put=(p,b={},o)=>api('PUT',p,b,o);
api.patch=(p,b,o)=>api('PATCH',p,b,o);
api.del=(p,b,o)=>api('DELETE',p,b,o);
