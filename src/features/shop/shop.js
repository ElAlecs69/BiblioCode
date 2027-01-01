import {st,save,addGems,MAX_HP,pass,infinite} from '../../core/store.js';
import {isGuest} from '../auth/session.js';
import {gateHtml,bindGate} from '../auth/gate.js';
import {RAR,TYPE,CAT,SELL,item,LV,XPL,PASS_PRICE,PROT_PRICE,MULT_PRICE,HP_PRICE,MULT_MIN,reward} from '../../data/shop.js';
import {MONTHS} from '../../data/challenges.js';
import {avatar,me,navAvatar,pushAvatar} from '../profile/profile.js';
import {toast} from '../../ui/toast.js';
import {sfx} from '../../core/audio.js';
import {renderShop as renderShopHtml} from '../../wasm/client-logic.js';

const F={tab:'t'};
const own=id=>!!st.own[id];
const lvl=()=>Math.min(LV,Math.floor((st.xp-pass().base)/XPL));
const worn=it=>Object.entries(it.set).every(([k,v])=>me()[k]===v);
const seed=s=>[...s].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
const rot=(k,pool,n)=>pool.map(i=>[seed(st.dt+k+i.id)%9973,i]).sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1]);
const mleft=()=>Math.max(0,(st.mult||0)-Date.now());
const clock=ms=>String(Math.floor(ms/6e4)).padStart(2,'0')+':'+String(Math.floor(ms/1e3)%60).padStart(2,'0');
const spend=n=>{if(st.g<n)return false;st.g-=n;return true};
const give=r=>{
  if(r.t==='gem')addGems(r.n);else if(r.t==='hp')st.hp=MAX_HP;else if(r.t==='prot')st.prot=(st.prot||0)+1;
  else if(r.t==='mult')st.mult=Math.max(Date.now(),st.mult||0)+MULT_MIN*6e4;else if(r.t==='skin')st.own[r.id]=1;
};
const lab=r=>r.t==='gem'?['💎','+'+r.n]:r.t==='hp'?['❤️','Vidas']:r.t==='prot'?['🧊','Protector']:r.t==='mult'?['🧪','EXP 2×']
  :[avatar({...me(),...item(r.id).set},44),item(r.id).name];

const cardData=it=>{
  const r=RAR[it.r],o=own(it.id),w=worn(it);
  return {
    id:it.id,name:it.name,rarityName:r.n,rarityColor:r.c,
    avatarHtml:avatar({...me(),...it.set},112),type:TYPE[it.t],
    state:w?'equipped':o?'owned':it.pass?'pass':'buy',
    disabled:st.g<it.price,price:it.price
  };
};
function skinsData(){
  const feat=rot('f',SELL.filter(i=>i.r>=3),1)[0],daily=rot('d',SELL.filter(i=>i!==feat),6),mine=CAT.filter(i=>own(i.id));
  const h=Math.ceil((new Date(new Date().getFullYear(),new Date().getMonth(),new Date().getDate()+1)-Date.now())/36e5);
  return {
    background:me().bg,avatarHtml:avatar(me(),170),hours:h,
    featured:feat?cardData(feat):null,daily:daily.map(cardData),
    owned:mine.map(cardData),ownedCount:mine.length,totalCount:CAT.length
  };
}
function passTab(){
  const p=pass(),L=lvl(),x=(st.xp-p.base)%XPL,pct=L>=LV?100:x/XPL*100;
  const cell=(n,prem)=>{
    const r=reward(n,prem),[ic,tx]=lab(r),k=(prem?'p':'f')+n,got=p.got[k],lock=prem&&!p.prem,ready=L>=n&&!got&&!lock;
    const cls=got?'got':ready?'ready':'wait';
    return {premium:!!prem,state:cls,disabled:!ready,claim:ready,claimKey:k,iconHtml:ic,text:tx,mark:got?'✓':lock?'🔒':''};
  };
  return {
    season:MONTHS[new Date().getMonth()].toUpperCase(),level:L,levelCount:LV,
    percent:pct,summary:L>=LV?'¡Pase completado!':`${x} / ${XPL} EXP para el nivel ${L+1}. Ganas EXP con cada lección.`,
    premium:!!p.prem,canBuy:st.g>=PASS_PRICE,price:PASS_PRICE,
    rows:Array.from({length:LV},(_,i)=>i+1).map(n=>({
      level:n,active:L>=n,cells:[cell(n,0),cell(n,1)]
    }))
  };
}
const storeData=()=>{
  const full=st.hp>=MAX_HP,inf=infinite(),on=mleft()>0,pr=st.prot||0;
  return {
    month:MONTHS[new Date().getMonth()],
    lifeRows:[
      {icon:'❤️',title:'Recupera tus vidas',text:'Recarga tu set de vidas y aumenta las posibilidades de terminar una lección.',action:'hp',buttonText:full?'LLENAS':'OBTENER POR',price:full?'':HP_PRICE,disabled:full||st.g<HP_PRICE},
      {icon:'💜',title:'Vidas ilimitadas',text:'¡Con el Pase Élite no te quedarás sin vidas!',action:'pass-tab',active:inf,disabled:inf}
    ],
    boostRows:[
      {icon:'🧊',title:'Protector de racha',text:'Mantiene tu racha si te saltas un día.',extra:`${pr} / 2 EQUIPADOS`,action:'prot',buttonText:pr>=2?'EQUIPADO':'COMPRAR',price:pr>=2?'':PROT_PRICE,disabled:pr>=2||st.g<PROT_PRICE,buttonClass:pr>=2?'sbtn':'sbtn buy'},
      {icon:'🧪',title:'Multiplicador de EXP',text:`Duplica los EXP de tus lecciones por los próximos ${MULT_MIN} minutos.`,extra:on?`⏳ ${clock(mleft())}`:'',clock:on,action:'mult',buttonText:on?'AÑADIR':'OBTENER',price:MULT_PRICE,disabled:st.g<MULT_PRICE}
    ]
  };
};
export function renderShop(root,{onChange}={}){
  const guest=isGuest();
  root.innerHTML=renderShopHtml({
    tab:F.tab,guest,
    gateHtml:guest?gateHtml('Crea tu perfil para usar skins','Las skins visten a tu personaje, y los invitados no tienen personaje ni perfil. Regístrate o ingresa para comprarlas y equiparlas.'):'',
    store:storeData(),skins:F.tab==='s'&&!guest?skinsData():{},pass:F.tab==='p'?passTab():{}
  });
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
