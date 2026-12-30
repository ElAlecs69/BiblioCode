// Proxy local entre BiblioCode y Piston. Solo escucha en loopback y solo acepta páginas locales.
import http from 'node:http';
const PISTON=process.env.PISTON_URL||'http://127.0.0.1:2000/api/v2';
const local=/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/;
http.createServer(async(req,res)=>{
  const origin=req.headers.origin||'';
  const send=(code,body)=>{res.writeHead(code,{'Content-Type':'application/json','Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type'});res.end(JSON.stringify(body))};
  if(!local.test(origin))return send(403,{error:'Origen no permitido.'});
  if(req.method==='OPTIONS')return send(200,{});
  if(req.method!=='POST'||req.url!=='/run')return send(404,{error:'No encontrado.'});
  try{
    let raw='';for await(const part of req){raw+=part;if(raw.length>100000)return send(413,{error:'Código demasiado largo.'})}
    const {language,code,stdin}=JSON.parse(raw);
    const r=await fetch(`${PISTON}/execute`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({language,version:'*',files:[{content:code}],stdin})});
    const j=await r.json();
    if(!r.ok)return send(502,{error:j.message||'Lenguaje no instalado.'});
    const failed=j.compile?.code?j.compile:j.run;
    send(200,{out:j.compile?.code?'':j.run.stdout,err:failed.code||failed.signal?failed.stderr||failed.output||`Terminado: ${failed.signal||failed.code}`:''});
  }catch{send(502,{error:'Piston no responde. ¿Está encendido el contenedor?'})}
}).listen(2001,'127.0.0.1',()=>console.log('Ejecutor en http://127.0.0.1:2001'));
