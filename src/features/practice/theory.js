// Práctica de teoría: tarjetas de recuerdo activo. Primero intentas recordar la respuesta; después la revelas y te calificas.
// El intervalo del siguiente repaso depende de tu calificación (repetición espaciada, ver services/theory.js).
import {GRADES,buildTheorySession,gradeCard} from '../../services/theory.js';
import {lessonModels} from '../../services/mastery.js';
import {st} from '../../core/store.js';
import {sfx} from '../../core/audio.js';
import {gradeTheorySession,renderTheoryCard,renderTheoryEnd} from '../../wasm/client-logic.js';

export function renderTheory(root,{course,bank,onBack,size=8}){
  const events=st.learning?.events||[],weak=new Map([...lessonModels(events,course.id).values()].map(m=>[m.lessonId,m.priority]));
  const queue=buildTheorySession(course,bank,{size,weak});
  const total=queue.length;
  const session={queue,done:0,shown:false,again:[],counts:{1:0,2:0,3:0,4:0}};
  const finish=()=>{
    root.innerHTML=renderTheoryEnd({total,repeated:session.counts[1]});
  };
  const show=()=>{
    if(!session.queue.length)return finish();
    const c=session.queue[0];
    root.innerHTML=renderTheoryCard({
      total,done:session.done,shown:session.shown,question:c.front,answer:c.answer,why:c.why,grades:GRADES
    });
  };
  root.onclick=e=>{
    const b=e.target.closest('[data-a],[data-g]');if(!b)return;
    if(b.dataset.a==='back')return onBack();
    if(b.dataset.a==='show'){session.shown=true;return show()}
    if(b.dataset.g){
      const grade=+b.dataset.g;
      const card=session.queue[0];
      const transition=gradeTheorySession({...session,grade});
      Object.assign(session,transition);
      gradeCard(card.id,grade);
      grade>=3?sfx.ok?.():sfx.no?.();session.shown=false;
      session.queue.length?show():finish();
    }
  };
  session.queue.length?show():finish();
}
