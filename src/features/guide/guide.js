import {speak} from '../../core/voice.js';
import {GUIDE} from '../../data/guide.js';
import {avatar} from '../profile/profile.js';
import {renderGuide as renderGuideHtml,renderGuideBody,filterGuideContent} from '../../wasm/client-logic.js';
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
    body.innerHTML=renderGuideBody(filterGuideContent({
      query:q,terms:g.terms,facts:g.facts,timeline:g.time
    }));
  };
  paint('');
  root.querySelector('#gq').oninput=e=>paint(e.target.value.trim());
  root.onclick=e=>{const b=e.target.closest('[data-say]');if(b)say(b.dataset.say)};
}
