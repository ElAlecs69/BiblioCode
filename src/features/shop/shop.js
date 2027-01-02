import {st,save,MAX_HP,pass,infinite} from '../../core/store.js';
import {isGuest} from '../auth/session.js';
import {gateHtml,bindGate} from '../auth/gate.js';
import {RAR,TYPE,CAT,SELL,item,LV,XPL,PASS_PRICE,PROT_PRICE,MULT_PRICE,HP_PRICE,MULT_MIN,reward} from '../../data/shop.js';
import {MONTHS} from '../../data/challenges.js';
import {avatar,me,navAvatar,pushAvatar} from '../profile/profile.js';
import {toast} from '../../ui/toast.js';
import {sfx} from '../../core/audio.js';
import {renderShop as renderShopHtml,shopApplyAction,shopRotation} from '../../wasm/client-logic.js';

const F={tab:'t'};
const own=id=>!!st.own[id];
const lvl=()=>Math.min(LV,Math.floor((st.xp-pass().base)/XPL));
const worn=it=>Object.entries(it.set).every(([k,v])=>me()[k]===v);
const mleft=()=>Math.max(0,(st.mult||0)-Date.now());
const clock=ms=>String(Math.floor(ms/6e4)).padStart(2,'0')+':'+String(Math.floor(ms/1e3)%60).padStart(2,'0');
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
  const rotation=shopRotation({date:String(st.dt)}),
    feat=item(rotation.featured),daily=rotation.daily.map(item).filter(Boolean),mine=CAT.filter(i=>own(i.id));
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
    const action=d.act==='hp'||d.act==='prot'||d.act==='mult'||d.act==='passbuy'||d.act==='reset'
      ?d.act:d.buy?'buy':d.eq?'equip':d.claim?'claim':null;
    if(action){
      const result=shopApplyAction({
        action,
        state:{g:st.g,hp:st.hp,prot:st.prot,mult:st.mult,own:st.own,me:st.me,bp:pass(),c:st.c,xp:st.xp},
        itemId:d.buy||d.eq||undefined,
        claimKey:d.claim||undefined,
        now:Date.now(),maxHp:MAX_HP
      });
      if(result.accepted){
        Object.assign(st,result.state);
        if(result.effect==='hp')msg=['❤️','Vidas recargadas'];
        else if(result.effect==='prot')msg=['🧊','Protector de racha'];
        else if(result.effect==='mult')msg=['🧪','Multiplicador 2× activo'];
        else if(result.effect==='passbuy')msg=['💜','¡Pase Élite activado!'];
        else if(result.effect==='buy'&&result.item)msg=[avatar({...me(),...result.item.set},44),result.item.name];
        else if(result.effect==='claim'&&result.reward)msg=lab(result.reward);
        if(result.effect==='equip'||result.effect==='reset')pushAvatar();
      }
    }
    save();if(msg){sfx.chest();toast({icon:msg[0],kicker:'TIENDA',title:msg[1],color:'#ffc800'})}
    navAvatar();onChange?onChange():renderShop(root,{onChange});
  };
}
export const tickShop=()=>{const e=document.getElementById('mtime');if(e)e.textContent='⏳ '+clock(mleft())};
