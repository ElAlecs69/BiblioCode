// Práctica de teoría: tarjetas de recuerdo activo. Primero intentas recordar la respuesta; después la revelas y te calificas.
// El intervalo del siguiente repaso depende de tu calificación (repetición espaciada, ver services/theory.js).
import {GRADES,buildTheorySession,gradeCard} from '../../services/theory.js';
import {lessonModels} from '../../services/mastery.js';
import {st} from '../../core/store.js';
import {sfx} from '../../core/audio.js';
import {renderTheoryCard,renderTheoryEnd} from '../../wasm/client-logic.js';

export function renderTheory(root,{course,bank,onBack,size=8}){
  const events=st.learning?.events||[],weak=new Map([...lessonModels(events,course.id).values()].map(m=>[m.lessonId,m.priority]));
  const queue=buildTheorySession(course,bank,{size,weak});
  const total=queue.length;let done=0,shown=false,again=new Set(),counts={1:0,2:0,3:0,4:0};
  const finish=()=>{
    root.innerHTML=renderTheoryEnd({total,repeated:counts[1]});
  };
  const show=()=>{
    if(!queue.length)return finish();
    const c=queue[0];
    root.innerHTML=renderTheoryCard({
      total,done,shown,question:c.front,answer:c.answer,why:c.why,grades:GRADES
    });
  };
  root.onclick=e=>{
    const b=e.target.closest('[data-a],[data-g]');if(!b)return;
    if(b.dataset.a==='back')return onBack();
    if(b.dataset.a==='show'){shown=true;return show()}
    if(b.dataset.g){
      const g=+b.dataset.g,c=queue.shift();counts[g]++;gradeCard(c.id,g);
      if(g===1&&!again.has(c.id)){again.add(c.id);queue.push(c)}else done++;     // «Otra vez»: la tarjeta vuelve al final una vez más en esta sesión
      g>=3?sfx.ok?.():sfx.no?.();shown=false;queue.length?show():finish();
    }
  };
  queue.length?show():finish();
}
