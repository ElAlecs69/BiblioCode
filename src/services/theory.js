// Práctica de TEORÍA: tarjetas de recuerdo activo con repetición espaciada (variante simplificada de SM-2).
// El contenido sale de los bancos de ejercicios que ya existen: el frente es la pregunta SIN opciones, y el reverso es la respuesta
// correcta + la explicación (`why`). Así la teoría que ya se escribió para cada lección se reutiliza y se traduce con el resto del contenido.
// El estado de cada tarjeta vive en st.theory.cards (se sincroniza con la cuenta como el resto del progreso).
import {st,save} from '../core/store.js';
import {courseLessonIds} from './learning-analytics.js';

const DAY=86400000,MIN=60000;
export const GRADES=[{g:1,label:'Otra vez',hint:'No lo recordaba'},{g:2,label:'Difícil',hint:'Con mucho esfuerzo'},{g:3,label:'Bien',hint:'Lo recordé'},{g:4,label:'Fácil',hint:'Sin dudar'}];

const store=()=>{st.theory&&typeof st.theory==='object'||(st.theory={cards:{}});st.theory.cards||(st.theory.cards={});return st.theory.cards};

// Estado inicial de una tarjeta: ef = facilidad (1.3–2.8), n = repasos seguidos con éxito, ivl = intervalo en días.
export const freshCard=()=>({ef:2.3,n:0,ivl:0,due:0,lapses:0,last:0});
// Aplica una calificación y devuelve la tarjeta nueva (pura: no toca st).
export function review(card,grade,now=Date.now()){
  const c={...freshCard(),...card};
  if(grade<=1){c.n=0;c.ivl=0;c.lapses++;c.ef=Math.max(1.3,c.ef-.2);c.due=now+10*MIN;}   // «otra vez»: reaparece en la misma sesión
  else{
    c.n++;
    c.ivl=c.n===1?(grade===4?3:1):c.n===2?(grade===4?7:3):Math.max(1,Math.round(c.ivl*c.ef*(grade===2?.8:grade===4?1.3:1)));
    c.ef=Math.min(2.8,Math.max(1.3,c.ef+(grade===2?-.15:grade===4?.1:0)));
    c.due=now+c.ivl*DAY;
  }
  c.last=now;return c;
}

// Convierte un ejercicio en tarjeta (o null si no sirve como teoría: sin explicación o sin respuesta textual).
export function toCard(ex){
  const why=String(ex?.why||'').trim(),q=String(ex?.q||'').trim();if(!why||!q)return null;
  let answer=null;
  if(ex.t==='mc'&&Array.isArray(ex.o)&&ex.o[ex.a]!=null)answer=String(ex.o[ex.a]);
  else if(ex.t==='type'&&Array.isArray(ex.a)&&ex.a.length)answer=String(ex.a[0]);
  else if(ex.t==='order'&&Array.isArray(ex.s))answer=ex.s.join(' → ');
  return answer==null?null:{front:q,answer,why};
}

// Lecciones de las que ya hay algo que repasar: completadas o con actividad registrada.
function studied(course,events,completed){
  const seen=new Set((events||[]).filter(e=>e.courseId===course.id&&e.lessonId).map(e=>e.lessonId));
  return courseLessonIds(course).filter(id=>completed?.[id]||seen.has(id));
}

// Sesión de teoría: primero lo que ya toca repasar (lo más vencido antes), luego tarjetas nuevas (máx. `maxNew`) de los temas más débiles.
// `weak` es un Map(lessonId → prioridad 0–1) opcional que viene del modelo de dominio.
export function buildTheorySession(course,bank,{size=8,maxNew=4,now=Date.now(),events=st.learning?.events,completed=st.pl,weak=new Map(),cards=store()}={}){
  const due=[],fresh=[];
  for(const lessonId of studied(course,events,completed)){
    (bank?.[lessonId]||[]).forEach((ex,i)=>{
      const card=toCard(ex);if(!card)return;
      const id=`${lessonId}:${i}`,s=cards[id],item={id,lessonId,...card,state:s||freshCard()};
      if(s&&s.due<=now)due.push({...item,late:(now-s.due)/DAY+(weak.get(lessonId)||0)});
      else if(!s)fresh.push({...item,late:(weak.get(lessonId)||0)});
    });
  }
  due.sort((a,b)=>b.late-a.late);fresh.sort((a,b)=>b.late-a.late);
  const out=[...due.slice(0,size)];
  for(const f of fresh){if(out.length>=size||out.filter(x=>!x.state.last).length>=maxNew)break;out.push(f)}
  return out;
}
export function countTheory(course,bank,{now=Date.now(),events=st.learning?.events,completed=st.pl,cards=store()}={}){
  let due=0,fresh=0;
  for(const lessonId of studied(course,events,completed))(bank?.[lessonId]||[]).forEach((ex,i)=>{if(!toCard(ex))return;const s=cards[`${lessonId}:${i}`];if(!s)fresh++;else if(s.due<=now)due++});
  return {due,fresh,total:due+fresh};
}
// Guarda la calificación de una tarjeta (la usa la interfaz).
export function gradeCard(id,grade,now=Date.now()){
  const cards=store();cards[id]=review(cards[id],grade,now);save();return cards[id];
}
