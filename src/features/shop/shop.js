import {st,save,MAX_HP,pass} from '../../core/store.js';
import {isGuest} from '../auth/session.js';
import {gateHtml,bindGate} from '../auth/gate.js';
import {RAR,TYPE,CAT,SELL,item,LV,XPL,PASS_PRICE,PROT_PRICE,MULT_PRICE,HP_PRICE,MULT_MIN,reward} from '../../data/shop.js';
import {MONTHS} from '../../data/challenges.js';
import {avatar,me,navAvatar,pushAvatar} from '../profile/profile.js';
import {toast} from '../../ui/toast.js';
import {sfx} from '../../core/audio.js';
import {renderShop as renderShopHtml,shopApplyAction,shopItemView,shopPassView,shopRotation,shopStoreView} from '../../wasm/client-logic.js';

const F={tab:'t'};
const own=id=>!!st.own[id];
const lvl=()=>Math.min(LV,Math.floor((st.xp-pass().base)/XPL));
const mleft=()=>Math.max(0,(st.mult||0)-Date.now());
const clock=ms=>String(Math.floor(ms/6e4)).padStart(2,'0')+':'+String(Math.floor(ms/1e3)%60).padStart(2,'0');
const lab=r=>r.t==='gem'?['💎','+'+r.n]:r.t==='hp'?['❤️','Vidas']:r.t==='prot'?['🧊','Protector']:r.t==='mult'?['🧪','EXP 2×']
  :[avatar({...me(),...item(r.id).set},44),item(r.id).name];

const cardData=it=>{
  const r=RAR[it.r],view=shopItemView({
    itemId:it.id,state:{g:st.g,own:st.own||{},me:me()}
  });
  return {
    id:view.id,name:it.name,rarityName:r.n,rarityColor:r.c,
    avatarHtml:avatar({...me(),...it.set},112),type:TYPE[it.t],
    state:view.status,disabled:view.disabled,price:view.price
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
  const view=shopPassView({pass:pass(),xp:st.xp,gems:st.g});
  return {
    season:MONTHS[new Date().getMonth()].toUpperCase(),
    level:view.level,levelCount:view.levelCount,
    percent:view.percent,summary:view.summary,premium:view.premium,
    canBuy:view.canBuy,price:view.price,
    rows:view.rows.map(row=>({
      ...row,
      cells:row.cells.map(cell=>{
        const [iconHtml,text]=lab(cell.reward);
        return {...cell,iconHtml,text};
      })
    }))
  };
}
const storeData=()=>{
  const view=shopStoreView({
    state:{g:st.g,hp:st.hp,prot:st.prot,mult:st.mult,bp:pass()},
    now:Date.now(),maxHp:MAX_HP
  });
  return {
    month:MONTHS[new Date().getMonth()],
    lifeRows:[
      {icon:'❤️',title:'Recupera tus vidas',text:'Recarga tu set de vidas y aumenta las posibilidades de terminar una lección.',action:'hp',buttonText:view.healthButtonText,price:view.healthDisplayPrice,disabled:view.healthDisabled},
      {icon:'💜',title:'Vidas ilimitadas',text:'¡Con el Pase Élite no te quedarás sin vidas!',action:'pass-tab',active:view.infiniteLives,disabled:view.infiniteLivesDisabled}
    ],
    boostRows:[
      {icon:'🧊',title:'Protector de racha',text:'Mantiene tu racha si te saltas un día.',extra:view.protectionExtra,action:'prot',buttonText:view.protectionButtonText,price:view.protectionDisplayPrice,disabled:view.protectionDisabled,buttonClass:view.protectionButtonClass},
      {icon:'🧪',title:'Multiplicador de EXP',text:`Duplica los EXP de tus lecciones por los próximos ${MULT_MIN} minutos.`,extra:view.multiplierActive?`⏳ ${clock(view.multiplierRemaining)}`:'',clock:view.multiplierActive,action:'mult',buttonText:view.multiplierButtonText,price:view.multiplierPrice,disabled:view.multiplierDisabled}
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
