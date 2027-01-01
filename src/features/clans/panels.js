// Paneles del clan: chat y guerra. Cada panel se monta en un contenedor y se sondea solo mientras está visible.
import {chatList,chatSend,chatDelete,warState,warSearch,warCancel,warHistory} from '../../services/clan-extras.js';
import {toast} from '../../ui/toast.js';
import {renderClanChatShell,renderClanChatMessages,renderClanWar} from '../../wasm/client-logic.js';

const hhmm=ms=>new Date(ms).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'});
const left=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${h} h ${String(m).padStart(2,'0')} min`:`${m} min ${String(s%60).padStart(2,'0')} s`};

const timers=new Set();
const every=(box,ms,f)=>{const t=setInterval(()=>{if(!box.isConnected||box.closest('.hide')){clearInterval(t);timers.delete(t);return}f()},ms);timers.add(t);return t};
export const stopPanels=()=>{for(const t of timers)clearInterval(t);timers.clear()};

// ───────────── chat ─────────────
export function mountChat(box,{clanId,role}){
  const mod=role==='leader'||role==='coleader';
  let msgs=[],last=0,err='',sending=false;
  box.innerHTML=renderClanChatShell();
  const log=box.querySelector('#ch-log'),input=box.querySelector('#ch-text'),errEl=box.querySelector('#ch-err');
  const paint=(stick=true)=>{
    log.innerHTML=renderClanChatMessages({
      moderator:mod,messages:msgs.map(message=>({...message,time:hhmm(message.at)}))
    });
    if(stick)log.scrollTop=log.scrollHeight;
    errEl.textContent=err
  };
  const merge=list=>{if(!list.length)return false;const seen=new Set(msgs.map(m=>m.id));let added=false;for(const m of list)if(!seen.has(m.id)){msgs.push(m);added=true}msgs=msgs.slice(-200);last=msgs.reduce((a,m)=>Math.max(a,m.id),0);return added};
  const nearBottom=()=>log.scrollHeight-log.scrollTop-log.clientHeight<80;
  (async()=>{const r=await chatList(clanId);if(!r.ok){err=r.why;return paint()}merge(r.messages);paint()})();
  every(box,3000,async()=>{
    if(document.hidden||!last&&!msgs.length&&false)return;
    const stick=nearBottom(),r=await chatList(clanId,{after:last});if(!r.ok||!r.messages.length)return;
    if(merge(r.messages))paint(stick);
  });
  const send=async()=>{
    const text=input.value;if(!text.trim()||sending)return;sending=true;
    const r=await chatSend(clanId,text);sending=false;
    if(!r.ok){err=r.why;errEl.textContent=err;return}
    err='';input.value='';merge([r.message]);paint(true);input.focus();
  };
  box.querySelector('#ch-send').onclick=send;
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();send()}};
  log.onclick=async e=>{
    const x=e.target.closest('[data-del]');if(!x)return;
    const r=await chatDelete(clanId,+x.dataset.del);if(!r.ok){toast({icon:'💬',kicker:'CHAT',title:'No se pudo borrar',text:r.why});return}
    msgs=msgs.filter(m=>m.id!==+x.dataset.del);paint(false);
  };
}

// ───────────── guerra ─────────────
export function mountWar(box,{clanId,onRole}){
  let st=null,hist=null,size=null,msg='',busy=false;
  const paint=()=>{
    box.innerHTML=renderClanWar({state:st,history:hist,size,message:msg});
    tick();
  };
  const tick=()=>box.querySelectorAll('[data-until]').forEach(el=>{el.textContent=left(+el.dataset.until-Date.now()-(box._skew||0))});
  const load=async()=>{const r=await warState();if(r.ok)box._skew=Date.now()-r.now;st=r;paint()};
  load();warHistory(clanId).then(r=>{if(r.ok){hist=r;paint()}});
  every(box,15000,()=>{if(!busy&&!document.hidden)load()});
  every(box,1000,tick);
  box.onclick=async e=>{
    const b=e.target.closest('[data-w]');if(!b||busy)return;const a=b.dataset.w;
    if(a==='size'){size=+b.dataset.n;return paint()}
    busy=true;const r=a==='search'?await warSearch(size||st.sizes[0]):await warCancel();busy=false;
    msg=r.ok?'':r.why;if(r.ok&&a==='search'&&r.state==='active')toast({icon:'⚔️',kicker:'GUERRA',title:'¡Encontramos rival!',text:'La guerra ya empezó. ¡A completar lecciones!'});
    await load();
  };
}
