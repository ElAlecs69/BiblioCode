// Práctica de teoría: tarjetas de recuerdo activo. Primero intentas recordar la respuesta; después la revelas y te calificas.
// El intervalo del siguiente repaso depende de tu calificación (repetición espaciada, ver services/theory.js).
import {GRADES,buildTheorySession,gradeCard} from '../../services/theory.js';
import {lessonModels} from '../../services/mastery.js';
import {st} from '../../core/store.js';
import {sfx} from '../../core/audio.js';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function renderTheory(root,{course,bank,onBack,size=8}){
  const events=st.learning?.events||[],weak=new Map([...lessonModels(events,course.id).values()].map(m=>[m.lessonId,m.priority]));
  const queue=buildTheorySession(course,bank,{size,weak});
  const total=queue.length;let done=0,shown=false,again=new Set(),counts={1:0,2:0,3:0,4:0};
  const finish=()=>{
    root.innerHTML=`<button class="plink back" data-a="back">← PRACTICAR</button><div class="th-end"><div class="cbig">🧠</div><h2>${total?'¡Sesión de teoría completa!':'No hay tarjetas por ahora'}</h2>
      <p class="mu">${total?`Repasaste ${total} tarjeta${total===1?'':'s'}. `+(counts[1]?`${counts[1]} volverán pronto. `:'')+'Las demás reaparecerán cuando estés por olvidarlas.':'Completa lecciones en Aprender y aquí aparecerá la teoría que ya viste.'}</p>
      <button class="big wide" data-a="back">LISTO</button></div>`;
  };
  const show=()=>{
    if(!queue.length)return finish();
    const c=queue[0];
    root.innerHTML=`<button class="plink back" data-a="back">← PRACTICAR</button>
      <div class="th-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i style="width:${total?done/total*100:0}%"></i></div>
      <article class="th-card">
        <small class="th-k">PREGUNTA · intenta recordarla antes de mirar</small>
        <h2 class="th-q">${esc(c.front)}</h2>
        ${shown?`<div class="th-a"><small class="th-k">RESPUESTA</small><p class="th-ans">${esc(c.answer)}</p><small class="th-k">POR QUÉ</small><p class="th-why">${esc(c.why)}</p></div>`:''}
      </article>
      ${shown?`<p class="mu th-ask">¿Qué tal te fue?</p><div class="th-grades">${GRADES.map(g=>`<button class="th-g g${g.g}" data-g="${g.g}"><b>${g.label}</b><small>${g.hint}</small></button>`).join('')}</div>`
        :'<button class="big wide" data-a="show">MOSTRAR RESPUESTA</button>'}`;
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
