import {st,save,addGems,MAX_HP,pass,infinite} from '../../core/store.js';
import {isGuest} from '../auth/session.js';
import {gateHtml,bindGate} from '../auth/gate.js';
import {RAR,TYPE,CAT,SELL,item,LV,XPL,PASS_PRICE,PROT_PRICE,MULT_PRICE,HP_PRICE,MULT_MIN,reward} from '../../data/shop.js';
import {MONTHS} from '../../data/challenges.js';
import {avatar,me,navAvatar,pushAvatar} from '../profile/profile.js';
import {toast} from '../../ui/toast.js';
import {sfx} from '../../core/audio.js';

const F={tab:'t'};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const own=id=>!!st.own[id];
const lvl=()=>Math.min(LV,Math.floor((st.xp-pass().base)/XPL));
const worn=it=>Object.entries(it.set).every(([k,v])=>me()[k]===v);
const seed=s=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
const rot=(k,pool,n)=>pool.map(i=>[seed(st.dt+k+i.id)%9973,i]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1]);
const mleft=()=>Math.max(0,(st.mult||0)-Date.now());
const clock=ms=>String(Math.floor(ms/6e4)).padStart(2,'0')+':'+String(Math.floor(ms/1e3)%60).padStart(2,'0');
const gem=n=>`<span class="gm">💎 ${n}</span>`;
const spend=n=>{if(st.g<n)return false;st.g-=n;return true};
const give=r=>{
  if(r.t==='gem')addGems(r.n);else if(r.t==='hp')st.hp=MAX_HP;else if(r.t==='prot')st.prot=(st.prot||0)+1;
  else if(r.t==='mult')st.mult=Math.max(Date.now(),st.mult||0)+MULT_MIN*6e4;else if(r.t==='skin')st.own[r.id]=1;
};
const lab=r=>r.t==='gem'?['💎','+'+r.n]:r.t==='hp'?['❤️','Vidas']:r.t==='prot'?['🧊','Protector']:r.t==='mult'?['🧪','EXP 2×']
  :[avatar({...me(),...item(r.id).set},44),item(r.id).name];

function row(ic,title,text,btn,extra=''){return `<div class="srow"><div class="sic">${ic}</div><div class="sbd"><h3>${title}</h3><p>${text}</p>${extra}</div>${btn}</div>`}
function storeTab(){
  const full=st.hp>=MAX_HP,inf=infinite(),on=mleft()>0,pr=st.prot||0;
  return `<div class="promo"><span class="tag">PASE</span><h2>Pase de batalla de ${MONTHS[new Date().getMonth()]}</h2><p>Sube de nivel con tu EXP y gana skins, gemas y potenciadores.</p><button class="big wht" data-tab="p">VER PASE</button></div>
<h2 class="ps">Vidas</h2><div class="sl">${row('❤️','Recupera tus vidas','Recarga tu set de vidas y aumenta las posibilidades de terminar una lección.',
 `<button class="sbtn buy" data-act="hp" ${full||st.g<HP_PRICE?'disabled':''}>${full?'LLENAS':'OBTENER POR '+gem(HP_PRICE)}</button>`)}
${row('💜','Vidas ilimitadas','¡Con el Pase Élite no te quedarás sin vidas!',inf?'<button class="sbtn" disabled>ACTIVO</button>':'<button class="sbtn pk" data-tab="p">PRUÉBALO</button>')}</div>
<h2 class="ps">Potenciadores</h2><div class="sl">${row('🧊','Protector de racha',`Mantiene tu racha si te saltas un día. <b class="ok">${pr} / 2 EQUIPADOS</b>`,
 `<button class="sbtn buy" data-act="prot" ${pr>=2||st.g<PROT_PRICE?'disabled':''}>${pr>=2?'EQUIPADO':'COMPRAR '+gem(PROT_PRICE)}</button>`)}
${row('🧪','Multiplicador de EXP',`Duplica los EXP de tus lecciones por los próximos ${MULT_MIN} minutos.`,
 `<button class="sbtn buy" data-act="mult" ${st.g<MULT_PRICE?'disabled':''}>${on?'AÑADIR ':'OBTENER '}${gem(MULT_PRICE)}</button>`,on?`<b class="ok" id="mtime">⏳ ${clock(mleft())}</b>`:'')}</div>`;
}
function icard(it){
  const r=RAR[it.r],o=own(it.id),w=worn(it);
  const b=w?'<button class="sbtn" disabled>EQUIPADO</button>':o?`<button class="sbtn on" data-eq="${it.id}">EQUIPAR</button>`
   :it.pass?'<button class="sbtn" disabled>PASE DE BATALLA</button>':`<button class="sbtn buy" data-buy="${it.id}" ${st.g<it.price?'disabled':''}>${gem(it.price)}</button>`;
  return `<div class="ic" style="--rc:${r.c}"><span class="rl">${r.n}</span><div class="ip">${avatar({...me(),...it.set},112)}</div><b>${esc(it.name)}</b><small>${TYPE[it.t]}</small>${b}</div>`;
}
function skinsTab(){
  const feat=rot('f',SELL.filter(i=>i.r>=3),1)[0],daily=rot('d',SELL.filter(i=>i!==feat),6),mine=CAT.filter(i=>own(i.id));
  const h=Math.ceil((new Date(new Date().getFullYear(),new Date().getMonth(),new Date().getDate()+1)-Date.now())/36e5);
  return `<div class="stage"><div class="sav" style="background:${me().bg}">${avatar(me(),170)}</div><div><h2>Tu look</h2><p class="mu">Compra atuendos, accesorios y auras. Se equipan al instante en tu perfil.</p><button class="pbtn sm" data-act="reset">QUITAR ACCESORIO Y AURA</button></div></div>
<h2 class="ps">Destacado</h2><div class="igrid one">${icard(feat)}</div>
<div class="phd"><h2 class="ps">Tienda diaria</h2><span class="tleft">⏱ ${h} ${h===1?'HORA':'HORAS'}</span></div><div class="igrid">${daily.map(icard).join('')}</div>
<h2 class="ps">Mi casillero <small class="mu">${mine.length}/${CAT.length}</small></h2>${mine.length?`<div class="igrid">${mine.map(icard).join('')}</div>`:'<p class="aempty">Aún no tienes skins.</p>'}`;
}
function passTab(){
  const p=pass(),L=lvl(),x=(st.xp-p.base)%XPL,pct=L>=LV?100:x/XPL*100;
  const cell=(n,prem)=>{
    const r=reward(n,prem),[ic,tx]=lab(r),k=(prem?'p':'f')+n,got=p.got[k],lock=prem&&!p.prem,ready=L>=n&&!got&&!lock;
    const cls=got?'got':ready?'ready':'wait';
    return `<button class="bpc ${prem?'prem':''} ${cls}" ${ready?`data-claim="${k}"`:'disabled'}><span class="bi">${ic}</span><small>${tx}</small><em>${got?'✓':lock?'🔒':''}</em></button>`;
  };
  const rows=Array.from({length:LV},(_,i)=>i+1).map(n=>`<div class="bpr${L>=n?' on':''}"><b class="bpn">${n}</b>${cell(n,0)}${cell(n,1)}</div>`).join('');
  return `<div class="bph"><div><span class="tag">TEMPORADA · ${MONTHS[new Date().getMonth()].toUpperCase()}</span><h2>Nivel ${L} <small>/ ${LV}</small></h2>
<div class="bar"><i style="width:${pct}%"></i></div><p class="mu">${L>=LV?'¡Pase completado!':`${x} / ${XPL} EXP para el nivel ${L+1}. Ganas EXP con cada lección.`}</p></div>
${p.prem?'<span class="tag ok2">ÉLITE ACTIVO</span>':`<button class="big pkb" data-act="passbuy" ${st.g<PASS_PRICE?'disabled':''}>Pase Élite · ${gem(PASS_PRICE)}</button>`}</div>
<div class="ben"><h3>Beneficios del Pase Élite</h3><ul><li>💜 Vidas ilimitadas toda la temporada</li><li>🎨 6 skins exclusivas (atuendos, auras y accesorios) que no se venden</li><li>🧪 Multiplicadores de EXP y 🧊 protectores extra</li><li>💎 Más gemas en cada nivel</li></ul></div>
<div class="bpt"><div class="bpr hd"><b></b><span>GRATIS</span><span>ÉLITE</span></div>${rows}</div>`;
}
export function renderShop(root,{onChange}={}){
  root.innerHTML=`<h1 class="ph">Tienda</h1><div class="stabs">${[['t','TIENDA'],['s','SKINS'],['p','PASE DE BATALLA']].map(([k,n])=>`<button class="${F.tab===k?'sel':''}" data-tab="${k}">${n}</button>`).join('')}</div>`
   +(F.tab==='t'?storeTab():F.tab==='s'?(isGuest()?gateHtml('Crea tu perfil para usar skins','Las skins visten a tu personaje, y los invitados no tienen personaje ni perfil. Regístrate o ingresa para comprarlas y equiparlas.'):skinsTab()):passTab());
  root.onclick=e=>{
    if(bindGate(e))return;
    const t=e.target.closest('[data-tab],[data-act],[data-buy],[data-eq],[data-claim]');if(!t||t.disabled)return;const d=t.dataset;let msg;
    if(isGuest()&&(d.buy||d.eq||d.act==='reset'))return;   // sin personaje no hay skins
    if(d.tab){F.tab=d.tab;renderShop(root,{onChange});return}
    if(d.act==='hp'&&spend(HP_PRICE)){st.hp=MAX_HP;msg=['❤️','Vidas recargadas']}
    else if(d.act==='prot'&&spend(PROT_PRICE)){st.prot=(st.prot||0)+1;msg=['🧊','Protector de racha']}
    else if(d.act==='mult'&&spend(MULT_PRICE)){give({t:'mult'});msg=['🧪','Multiplicador 2× activo']}
    else if(d.act==='passbuy'&&spend(PASS_PRICE)){pass().prem=1;msg=['💜','¡Pase Élite activado!']}
    else if(d.act==='reset'){Object.assign(st.me=st.me||{},{acc:0,aura:''});pushAvatar()}
    else if(d.buy){const it=item(d.buy);if(it&&!own(it.id)&&spend(it.price)){st.own[it.id]=1;msg=[avatar({...me(),...it.set},44),it.name]}}
    else if(d.eq){st.me=Object.assign(st.me||{},item(d.eq).set);pushAvatar()}
    else if(d.claim){const p=pass(),n=+d.claim.slice(1);if(!p.got[d.claim]){p.got[d.claim]=1;give(reward(n,d.claim[0]==='p'));msg=lab(reward(n,d.claim[0]==='p'))}}
    save();if(msg){sfx.chest();toast({icon:msg[0],kicker:'TIENDA',title:msg[1],color:'#ffc800'})}
    navAvatar();onChange?onChange():renderShop(root,{onChange});
  };
}
export const tickShop=()=>{const e=document.getElementById('mtime');if(e)e.textContent='⏳ '+clock(mleft())};
