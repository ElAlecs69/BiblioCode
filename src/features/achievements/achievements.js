import {st} from '../../core/store.js';
import {ACH,DIFFS,CATS} from '../../data/achievements.js';
import {face} from './faces.js';
import {progressOf} from './engine.js';
import {statsFor} from './stats.js';
import {track} from '../progress/track.js';
import {filterAchievements,renderAchievementsShell,renderAchievementResults} from '../../wasm/client-logic.js';

const F={cat:'all',diff:-1,status:'all',sort:'cat',q:'',lim:40};
const fmt=n=>n.toLocaleString('es-MX');
const when=t=>new Date(t).toLocaleDateString(document.documentElement.lang||'es-MX',{day:'numeric',month:'short',year:'numeric'});
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const catalog=ACH.map(({id,cat,d,secret,name,desc,key,n})=>({id,cat,d,secret,name,desc,key,n}));

function visible(stats){
  return filterAchievements({
    catalog,unlocked:st.ach,stats,
    filters:{cat:F.cat,diff:F.diff,status:F.status,sort:F.sort,q:F.q}
  });
}
export function renderAchievements(root,{fresh=false}={}){
  const since=root._since??(root._since=st.aseen||0);
  if(fresh){root._since=st.aseen||0;st.aseen=Date.now()}
  const total=ACH.length,done=Object.keys(st.ach).length,gems=ACH.filter(a=>st.ach[a.id]).reduce((s,a)=>s+DIFFS[a.d].gems,0),per=done/total*100;
  const difficulties=DIFFS.map((d,i)=>{
    const all=ACH.filter(a=>a.d===i);
    return {index:i,color:d.c,name:d.n,won:all.filter(a=>st.ach[a.id]).length,total:all.length,selected:F.diff===i,faceHtml:face(i,34)};
  });
  const categories=[{k:'all',n:'Todos',icon:'✨'},...CATS].map(c=>({
    key:c.k,name:c.n,icon:c.icon,
    count:c.k==='all'?total:ACH.filter(a=>a.cat===c.k).length,
    selected:F.cat===c.k
  }));
  root.innerHTML=renderAchievementsShell({
    doneText:fmt(done),totalText:fmt(total),gemsText:fmt(gems),percent:per,
    query:F.q,difficulties,categories
  });
  root.querySelector('#as').value=F.status;root.querySelector('#ao').value=F.sort;
  const paint=()=>{
    const stats=statsFor(st),l=visible(stats),shown=l.slice(0,F.lim);
    const items=shown.map(a=>{
      const unlocked=!!st.ach[a.id],hidden=a.secret&&!unlocked,progress=progressOf(a,stats),d=DIFFS[a.d];
      return {
        hidden,unlocked,isNew:unlocked&&st.ach[a.id]>since,
        color:hidden?'#3b4d57':d.c,faceHtml:face(hidden?-1:a.d,52,!unlocked),
        name:a.name,description:a.desc,date:unlocked?when(st.ach[a.id]):'',
        difficulty:d.n,gems:d.gems,
        progress:!hidden&&!unlocked&&progress?{
          max:progress.n,value:Math.floor(progress.v),width:progress.v/progress.n*100,
          valueText:fmt(Math.floor(progress.v)),maxText:fmt(progress.n)
        }:null
      };
    });
    const rendered=renderAchievementResults({items,empty:shown.length===0,remaining:l.length-F.lim});
    root.querySelector('#alist').innerHTML=rendered.list;
    root.querySelector('#amore').innerHTML=rendered.more;
    root.querySelectorAll('.dchip').forEach(b=>{const s=F.diff===+b.dataset.diff;b.classList.toggle('sel',s);b.setAttribute('aria-pressed',s)});
    root.querySelectorAll('.cat').forEach(b=>{const s=F.cat===b.dataset.cat;b.classList.toggle('sel',s);b.setAttribute('aria-pressed',s)});
  };
  root.onclick=e=>{
    const d=e.target.closest('[data-diff]'),c=e.target.closest('[data-cat]');
    if(d){F.diff=F.diff===+d.dataset.diff?-1:+d.dataset.diff;F.lim=40;paint()}
    else if(c){F.cat=c.dataset.cat;F.lim=40;paint()}
    else if(e.target.id==='more'){F.lim+=40;paint()}
  };
  root.querySelector('#aq').oninput=e=>{F.q=e.target.value.trim();F.lim=40;paint();if(norm(F.q)==='manzana'&&!st.c.apple)track.poke('apple')};
  root.querySelector('#as').onchange=e=>{F.status=e.target.value;F.lim=40;paint()};
  root.querySelector('#ao').onchange=e=>{F.sort=e.target.value;F.lim=40;paint()};
  paint();
}
