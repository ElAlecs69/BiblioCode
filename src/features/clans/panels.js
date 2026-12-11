// Paneles del clan: chat y guerra. Cada panel se monta en un contenedor y se sondea solo mientras está visible.
import {chatList,chatSend,chatDelete,warState,warSearch,warCancel,warHistory} from '../../services/clan-extras.js';
import {myId} from '../../services/social.js';
import {toast} from '../../ui/toast.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hhmm=ms=>new Date(ms).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'});
const left=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${h} h ${String(m).padStart(2,'0')} min`:`${m} min ${String(s%60).padStart(2,'0')} s`};

const timers=new Set();
const every=(box,ms,f)=>{const t=setInterval(()=>{if(!box.isConnected||box.closest('.hide')){clearInterval(t);timers.delete(t);return}f()},ms);timers.add(t);return t};
export const stopPanels=()=>{for(const t of timers)clearInterval(t);timers.clear()};

// ───────────── chat ─────────────
export function mountChat(box,{clanId,role}){
  const me=myId(),mod=role==='leader'||role==='coleader';
  let msgs=[],last=0,err='',sending=false;
  const canDel=m=>m.kind==='text'&&(m.mine||mod);
  const row=m=>m.kind==='system'?`<div class="ch-sys">${esc(m.body)}</div>`
    :`<div class="ch-m${m.mine?' mine':''}" data-id="${m.id}">${m.mine?'':`<button class="ch-n plk" data-player="${esc(m.user||'')}">${esc(m.name||'Jugador')}</button>`}<div class="ch-b"><span>${esc(m.body)}</span><small>${hhmm(m.at)}${canDel(m)?` <button class="ch-x" data-del="${m.id}" aria-label="Borrar mensaje">✕</button>`:''}</small></div></div>`;
  box.innerHTML=`<div class="ch-log" id="ch-log" role="log" aria-live="polite" tabindex="0"></div><p class="rerr" role="alert" id="ch-err"></p>
    <div class="ch-in"><input class="inp" id="ch-text" maxlength="500" placeholder="Escribe al clan…" autocomplete="off" aria-label="Mensaje para el clan"><button class="big" id="ch-send">Enviar</button></div>`;
  const log=box.querySelector('#ch-log'),input=box.querySelector('#ch-text'),errEl=box.querySelector('#ch-err');
  const paint=(stick=true)=>{log.innerHTML=msgs.length?msgs.map(row).join(''):'<p class="aempty">Aún no hay mensajes. ¡Saluda a tu clan!</p>';if(stick)log.scrollTop=log.scrollHeight;errEl.textContent=err};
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
  const side=(s,cls)=>`<div class="wr-side ${cls}"><span class="wr-em" style="--cc:${esc(s.color)}">${esc(s.emoji)}</span><b>${esc(s.name)}</b><div class="wr-n">${s.lessons}</div><small>lecciones</small></div>`;
  const players=(w,mine)=>`<ol class="wr-pl">${w.players.filter(p=>p.mine===mine).map(p=>`<li${p.me?' class="me"':''}><span>${esc(p.me?'Tú':p.name)}</span><b>${p.lessons}</b></li>`).join('')}</ol>`;
  const result=w=>w.winner==='you'?['🏆','¡Ganaron la guerra!']:w.winner==='them'?['🛡️','Perdieron la guerra']:['🤝','Empate'];
  const histHtml=()=>hist&&(hist.record.wins+hist.record.losses+hist.record.draws)?`<div class="sec">HISTORIAL · ${hist.record.wins}G ${hist.record.losses}P ${hist.record.draws}E</div><div class="du-hist">${hist.wars.slice(0,5).map(h=>`<div class="du-h ${h.result==='win'?'win':h.result==='loss'?'lose':'draw'}"><span>${h.result==='win'?'🏆':h.result==='loss'?'💥':'🤝'} vs ${esc(h.opponent)} (${h.size} vs ${h.size})</span><b>${h.mine}–${h.theirs}</b></div>`).join('')}</div>`:'';
  const paint=()=>{
    if(!st){box.innerHTML='<p class="mu">Cargando guerra…</p>';return}
    if(!st.ok){box.innerHTML=`<p class="aempty">${esc(st.why)}</p>`;return}
    let h='';
    if(st.war){
      const w=st.war,total=Math.max(1,w.you.lessons+w.them.lessons);
      h=`<div class="wr-board">${side(w.you,'you')}<div class="wr-mid"><b>VS</b><small>${w.size} vs ${w.size}</small></div>${side(w.them,'them')}</div>
        <div class="wr-bar" aria-hidden="true"><i style="width:${w.you.lessons/total*100}%"></i></div>
        <p class="wr-time">⏱ Termina en <b data-until="${w.endsAt}"></b></p>
        <p class="mu wr-help">Gana el clan que termine <b>más lecciones</b> en Aprender (no cuentan los repasos). Cada integrante aporta hasta ${w.mine.cap}.</p>
        ${w.mine.onRoster?`<div class="wr-me">Tu aporte: <b>${w.mine.lessons}</b> / ${w.mine.cap} lecciones</div>`:'<div class="wr-me off">No estás en la lista de esta guerra (participan los más activos del clan).</div>'}
        <div class="wr-cols"><div><div class="sec">TU CLAN</div>${players(w,true)}</div><div><div class="sec">RIVAL</div>${players(w,false)}</div></div>`;
    }else if(st.queue){
      h=`<div class="du-wait"><div class="cbig">🔎</div><h2>Buscando un clan rival…</h2><p class="mu">Guerra de ${st.queue.size} contra ${st.queue.size}. Se empareja con otro clan que busque el mismo tamaño.</p>${st.canSearch?'<button class="pbtn wide" data-w="cancel">CANCELAR BÚSQUEDA</button>':''}</div>`;
    }else{
      const sz=size||st.sizes[0];
      h=`${st.last?`<div class="wr-last ${st.last.winner}"><div class="cbig">${result(st.last)[0]}</div><h3>${result(st.last)[1]}</h3><p class="mu">${esc(st.last.you.name)} ${st.last.you.lessons} – ${st.last.them.lessons} ${esc(st.last.them.name)}</p></div>`:''}
        <div class="du-wait"><div class="cbig">⚔️</div><h2>Guerra de clanes</h2><p class="mu">Dos clanes compiten ${st.hours} horas: gana el que termine más lecciones. Participan los integrantes más activos de cada clan.</p>
        ${st.canSearch?`<div class="sec">TAMAÑO DE LA GUERRA</div><div class="du-chips">${st.sizes.map(n=>`<button class="du-chip${n===sz?' sel':''}" data-w="size" data-n="${n}">${n} vs ${n}</button>`).join('')}</div><button class="big wide" data-w="search">⚔️ BUSCAR GUERRA</button>`
          :'<p class="mu">Solo el fundador y los colíderes pueden buscar guerra.</p>'}</div>`;
    }
    box.innerHTML=h+`<p class="rerr" role="alert">${esc(msg)}</p>`+histHtml();tick();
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
