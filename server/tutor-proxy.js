// Proxy del tutor IA: guarda la clave en el servidor (nunca en el navegador) y reenvía las preguntas.
// Proveedor por defecto: Google Gemini (capa gratuita). Para DeepSeek de pago: PROVIDER=deepseek.
// Uso:  GEMINI_API_KEY=... node server/tutor-proxy.js      (o pon la clave en .env y ejecuta: npm run tutor)
import http from 'node:http';
import fs from 'node:fs';

// Carga .env sin dependencias (líneas CLAVE=valor).
try{for(const l of fs.readFileSync(new URL('../.env',import.meta.url),'utf8').split(/\r?\n/)){
  const m=l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);if(m&&!(m[1] in process.env))process.env[m[1]]=m[2].replace(/^["']|["']$/g,'')}}catch{}

const PROVIDERS={
  gemini:{key:'GEMINI_API_KEY',url:'https://generativelanguage.googleapis.com/v1beta/openai',model:'gemini-4-hydrogen',maxTokens:2000,extra:{}},
  deepseek:{key:'DEEPSEEK_API_KEY',url:'https://api.deepseek.com',model:'deepseek-flash',maxTokens:800,extra:{thinking:{type:'disabled'}}}};
const PROVIDER=process.env.PROVIDER||'gemini',PV=PROVIDERS[PROVIDER];
if(!PV){console.error('PROVIDER debe ser gemini o deepseek');process.exit(1)}
const KEY=process.env[PV.key]||'';
const UPSTREAM=(process.env.UPSTREAM_BASE_URL||PV.url).replace(/\/$/,'');
const MODEL=process.env.TUTOR_MODEL||PV.model;
// Si el modelo principal no existe o no está disponible, se prueban estos en orden y se recuerda el que funcione.
const FALLBACKS=PROVIDER==='gemini'?['gemini-3.8-flash','gemini-3.6-flash','gemini-3.5-flash-lite']:[];
const CHAIN=[MODEL,...FALLBACKS.filter(m=>m!==MODEL)];let active=MODEL,switchedAt=0;
// OJO: PORT del .env es el de la app (3000); el proxy usa su propio TUTOR_PORT para no pisarlo.
const PORT=Number(process.env.TUTOR_PORT||8787);
const MAX_TOKENS=Number(process.env.MAX_TOKENS||PV.maxTokens),LIMIT=Number(process.env.RATE_LIMIT_PER_MIN||20);
// Orígenes que pueden usar el proxy (localhost/127.0.0.1 en cualquier puerto, más los que agregues separados por coma).
const EXTRA=(process.env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
const allowed=o=>!!o&&(/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)||EXTRA.includes(o));

const hits=new Map(); // límite simple por IP: LIMIT preguntas por minuto
const limited=ip=>{const now=Date.now(),a=(hits.get(ip)||[]).filter(t=>now-t<60000);a.push(now);hits.set(ip,a);return a.length>LIMIT};
setInterval(()=>{const now=Date.now();for(const[k,a]of hits)if(!a.some(t=>now-t<60000))hits.delete(k)},60000).unref();

const send=(res,code,obj,cors={})=>{if(code>=400)console.error(`[${new Date().toLocaleTimeString()}] rechazada con HTTP ${code}: ${obj.error||''}`);res.writeHead(code,{'Content-Type':'application/json',...cors});res.end(JSON.stringify(obj))};
const readBody=req=>new Promise((ok,no)=>{let b='';req.on('data',c=>{b+=c;if(b.length>64e3){no(new Error('too_large'));req.destroy()}});req.on('end',()=>ok(b));req.on('error',no)});

http.createServer(async(req,res)=>{
  const o=req.headers.origin,cors=allowed(o)?{'Access-Control-Allow-Origin':o,'Vary':'Origin','Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'POST,GET,OPTIONS'}:{};
  if(req.method==='OPTIONS'){res.writeHead(204,cors);return res.end()}
  if(o&&!allowed(o))return send(res,403,{error:'origin_not_allowed'});
  const path=req.url.split('?')[0];
  // El cliente consulta los modelos si el configurado no existe: aquí siempre hay uno.
  if(req.method==='GET'&&path==='/api/tutor/models')return send(res,200,{data:[{id:active}]},cors);
  if(req.method==='GET'&&path==='/api/tutor/health')return send(res,200,{ok:true,provider:PROVIDER,keyConfigured:!!KEY,model:active},cors);
  if(req.method!=='POST'||path!=='/api/tutor/chat/completions')return send(res,404,{error:'not_found'},cors);
  if(!KEY)return send(res,503,{error:`Falta ${PV.key} en el servidor.`},cors);
  if(limited(req.socket.remoteAddress))return send(res,429,{error:'rate_limited'},cors);
  let body;try{body=JSON.parse(await readBody(req))}catch{return send(res,400,{error:'invalid_body'},cors)}
  const messages=Array.isArray(body.messages)?body.messages.slice(-24).map(m=>({role:['system','user','assistant'].includes(m?.role)?m.role:'user',content:String(m?.content??'').slice(0,6000)})):[];
  if(!messages.length)return send(res,400,{error:'no_messages'},cors);
  // Solo se reenvía lo necesario: el modelo y los límites los decide el servidor, no el navegador.
  const base={messages,temperature:Math.min(Math.max(Number(body.temperature)||.3,0),1.5),
    max_tokens:Math.min(Number(body.max_tokens)||MAX_TOKENS,MAX_TOKENS),...PV.extra,
    // Sin esto Gemini «piensa» y gasta el límite de tokens antes de escribir: la respuesta sale cortada a media frase.
    ...(PROVIDER==='gemini'?{reasoning_effort:process.env.REASONING_EFFORT||'none'}:{}),stream:false};
  // Primero el modelo que ya funcionó; luego el resto de la cadena.
  if(active!==MODEL&&Date.now()-switchedAt>300000)active=MODEL; // a los 5 min vuelve a intentar el modelo principal
  const order=[active,...CHAIN.filter(m=>m!==active)];let last={status:502,text:JSON.stringify({error:'upstream_unavailable'})};
  for(const m of order){
    try{
      const r=await fetch(UPSTREAM+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+KEY,'x-goog-api-key':KEY},body:JSON.stringify({...base,model:m}),signal:AbortSignal.timeout(90000)});
      const text=await r.text();
      if(r.ok){
        // Una respuesta 200 puede venir vacía (p. ej. el modelo gastó los tokens «pensando»): se normaliza y, si no hay texto, se prueba otro modelo.
        let j;try{j=JSON.parse(text);if(Array.isArray(j))j=j[0]}catch{j=null}
        const ch=j?.choices?.[0],c=ch?.message?.content,out=(Array.isArray(c)?c.map(x=>x?.text||'').join(''):String(c??'')).replace(/<think>[\s\S]*?<\/think>/gi,'').trim();
        console.log(`[${new Date().toLocaleTimeString()}] ${m} → HTTP 200 · fin: ${ch?.finish_reason??'?'} · ${out.length} caracteres`);
        if(out){if(m!==active){console.log('Modelo en uso:',m);active=m;switchedAt=Date.now()}
          res.writeHead(200,{'Content-Type':'application/json',...cors});return res.end(JSON.stringify({choices:[{message:{role:'assistant',content:out},finish_reason:ch?.finish_reason}]}))}
        console.error('   respuesta vacía, cuerpo:',text.slice(0,500));last={status:502,text:JSON.stringify({error:'empty_response'})};continue}
      console.error(`[${new Date().toLocaleTimeString()}] ${m} → HTTP ${r.status}: ${text.slice(0,400)}`);
      // Si el modelo no acepta reasoning_effort, se reintenta el mismo modelo sin ese parámetro.
      if(r.status===400&&/reasoning/i.test(text)&&base.reasoning_effort){delete base.reasoning_effort;order.splice(order.indexOf(m)+1,0,m);continue}
      last={status:r.status,text};
      // Se prueba otro modelo si este no existe (404) o está saturado/sin cupo (429, 5xx); con clave inválida (401/403) no tiene sentido.
      if(!([404,429,500,502,503,504].includes(r.status)||(r.status===400&&/model/i.test(text))))break;
    }catch(e){console.error(`[${new Date().toLocaleTimeString()}] ${m} → sin conexión: ${e.message}`);last={status:502,text:JSON.stringify({error:'upstream_unavailable'})};break}
  }
  res.writeHead(last.status,{'Content-Type':'application/json',...cors});res.end(last.text);
}).listen(PORT,'127.0.0.1',()=>console.log(`Proxy del tutor en http://127.0.0.1:${PORT}/api/tutor · ${PROVIDER} · modelo ${MODEL} · clave ${KEY?'configurada':'FALTA ('+PV.key+')'}`));
