// Biomas y temas de Geometría Analítica: reutilizan el arte de otros biomas con diálogos y curiosidades propios.
import {BIOMES} from './biomes.js';
import {THEMES} from '../game/themes.js';
import {FACTS} from '../game/facts.js';
import {GA} from '../data/geometry-content.js';
import {PHYS} from '../data/physics-content.js';
import {PROG} from '../data/programming-content.js';
import {SHARED} from '../data/shared-world-talk.js';
export function installGeometryWorlds(){
  for(const s of [...GA,...SHARED,...PHYS,...PROG]){
    if(BIOMES[s.id])continue;
    const base=BIOMES[s.base],th=THEMES[s.base];let p=0;
    const note=(title,i)=>({n:title,c:'#8fd3ff',t:[s.people[i%2][1][1],s.egg]});
    const landmarks=base.landmarks.map((l,i)=>{
      if(l.bld){const fact=`${s.id}-b${i}`;FACTS[fact]=note(s.place,i);return {...l,fact}}
      if(l.kind==='egg')return {...l,talk:{n:'Acertijo geométrico',c:'#ffd23f',t:[s.egg]}};
      const person=s.people[p++];
      return person?{...l,talk:{n:person[0],c:'#ffd23f',t:person[1]}}:null;
    }).filter(Boolean);
    const first=base.landmarks.find(l=>l.talk&&l.kind!=='egg');
    if(first&&s.people[p])landmarks.push({...first,at:.74,talk:{n:s.people[p][0],c:'#8fd3ff',t:s.people[p][1]}});
    BIOMES[s.id]={...base,landmarks};
    if(/^(ga|fi|pr)-/.test(s.id))FACTS[s.id]={n:s.place,c:'#8fd3ff',t:[s.egg]};
    THEMES[s.id]={...th,sights:/^(ga|fi|pr)-/.test(s.id)?[s.id]:th.sights,boss:{...th.boss,name:s.boss,title:`Jefe final · ${s.place}`}};
  }
}
