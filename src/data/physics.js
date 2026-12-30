// Módulo de Física: Mecánica (Unidad 5). Ver docs/curriculo-unidad-5.md.
import {lessons} from './exercises.js';
import {PHYS} from './physics-content.js';
const T=([q,a,why])=>({t:'type',q,a:[a],ph:'Número',why});
PHYS.forEach((s,i)=>{lessons[`fi${i+1}`]=s.ex.map(T);lessons[`boss-fi${i+1}`]=s.bx.map(T)});
export const physicsModule={id:'fisica',name:'Física',area:'Ciencias básicas',units:PHYS.map((s,i)=>({
  id:s.id,title:s.title,color:s.color,dark:s.color,world:s.id,place:s.place,hero:s.people[0][0],note:s.idea,boss:{name:s.boss,title:'Jefe final'},
  nodes:[{id:s.id,icon:s.icon,title:s.title,kind:'lessons',lessons:[`fi${i+1}`],intro:{lessonId:`${s.id}-cine`}},
    {id:`${s.id}-jefe`,icon:'👹',title:`Jefe final: ${s.boss}`,lessonId:`boss-fi${i+1}`,kind:'boss'}]}))};
