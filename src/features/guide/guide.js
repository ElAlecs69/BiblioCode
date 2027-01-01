import {speak} from '../../core/voice.js';
import {GUIDE} from '../../data/guide.js';
import {avatar} from '../profile/profile.js';
import {renderGuide as renderGuideHtml,renderGuideBody} from '../../wasm/client-logic.js';
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const say=speak;
export function renderGuide(root,unit){
  const g=GUIDE[unit.id];
  const hero=g?avatar({skin:'#fcd5b0',glass:0,acc:0,aura:'',name:g.hero.name,...g.hero},150):'';
  root.innerHTML=renderGuideHtml({
    hasGuide:!!g,
    color:unit.color||'',
    avatarHtml:hero,
    section:unit.section,
    unitTitle:unit.title,
    place:unit.place,
    intro:g?.intro||''
  });
  if(!g)return;
  const body=root.querySelector('#gbody');
  const paint=q=>{
    const k=norm(q),has=s=>!k||norm(s).includes(k);
    const terms=g.terms.filter(x=>has(x.t+' '+x.d+' '+(x.f||'')));
    const facts=g.facts.filter(has),time=g.time.filter(x=>has(x[0]+' '+x[1]));
    body.innerHTML=renderGuideBody({
      terms:terms.map(x=>({title:x.t,description:x.d,formula:x.f||''})),
      facts,
      timeline:time
    });
  };
  paint('');
  root.querySelector('#gq').oninput=e=>paint(e.target.value.trim());
  root.onclick=e=>{const b=e.target.closest('[data-say]');if(b)say(b.dataset.say)};
}
