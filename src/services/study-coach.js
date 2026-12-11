// Entrenador de estudio: convierte el modelo del estudiante en un plan corto y accionable.
//  · Siempre hay un plan LOCAL (reglas sobre los números del modelo): funciona sin internet y sin IA.
//  · Si la persona lo pide, la IA del tutor redacta un plan más natural. A la IA se le envían SOLO cifras agregadas por tema
//    (porcentajes, días, conteos) y el nombre del tema del temario; nunca respuestas, texto escrito, nombre, correo ni identificadores.
import {ask} from './tutor.js';

const pct=x=>Math.round(Math.max(0,Math.min(1,x))*100);
export const WHY_TEXT={
  errors:'Fallas seguido al primer intento',forgetting:'Ya se te está olvidando',slow:'Aciertas, pero con mucho esfuerzo',
  hints:'Dependes de las pistas',declining:'Vas bajando últimamente',unsure:'Aún hay pocos datos: practica más'};
export const WHY_ICON={errors:'🎯',forgetting:'⏰',slow:'🐢',hints:'💡',declining:'📉',unsure:'🔎'};

// Hechos anonimizados (lo único que puede salir del dispositivo).
export function coachFacts(topics,summary,theory={due:0,fresh:0}){
  return {
    retainedNowPct:summary?.retainedNow==null?null:pct(summary.retainedNow),
    retainedIn7DaysPct:summary?.retainedIn7==null?null:pct(summary.retainedIn7),
    lessonsDueForReview:summary?.due||0,theoryCardsDue:theory.due,theoryCardsNew:theory.fresh,
    topics:topics.slice(0,6).map(t=>({topic:String(t.title).slice(0,60),strengthPct:pct(t.strength),firstTryPct:pct(t.firstTryRate),
      trend:t.trend>.15?'up':t.trend<-.15?'down':'flat',slowerThanUsual:t.fluency<.5,needsReview:!!t.due,issue:t.weakness,answers:t.evidence}))
  };
}

// Plan local, determinista.
export function localPlan(facts){
  const L=[],t=facts.topics;
  if(!t.length&&!facts.theoryCardsDue&&!facts.theoryCardsNew)return 'Completa algunas lecciones en Aprender y aquí aparecerá tu plan personalizado.';
  if(t[0])L.push(`Empieza por «${t[0].topic}»: ${WHY_TEXT[t[0].issue].toLowerCase()} (dominas ~${t[0].strengthPct} %).`);
  if(t[1])L.push(`Después, «${t[1].topic}» (~${t[1].strengthPct} %).`);
  if(facts.theoryCardsDue)L.push(`Repasa ${facts.theoryCardsDue} tarjeta${facts.theoryCardsDue===1?'':'s'} de teoría que ya tocan: son 3 minutos y fijan lo aprendido.`);
  else if(facts.theoryCardsNew)L.push(`Lee y recuerda ${Math.min(facts.theoryCardsNew,4)} tarjetas nuevas de teoría.`);
  if(facts.retainedIn7DaysPct!=null&&facts.retainedNowPct!=null&&facts.retainedNowPct-facts.retainedIn7DaysPct>=8)
    L.push(`Si hoy no repasas, tu retención bajaría de ~${facts.retainedNowPct} % a ~${facts.retainedIn7DaysPct} % en una semana.`);
  return L.map(x=>'• '+x).join('\n');
}

const SYSTEM=`Eres un entrenador de estudio breve y amable para una app de aprendizaje de matemáticas. Recibes un JSON con cifras agregadas de la persona (no hay respuestas ni datos personales). Escribe en español un plan para HOY de 3 a 4 viñetas cortas que empiecen con «• », máximo 90 palabras en total. Prioriza el primer tema de la lista, menciona la teoría pendiente si la hay y, si la retención proyectada baja, explica por qué conviene repasar hoy. No inventes temas que no estén en el JSON, no uses títulos ni listas anidadas, no des diagnósticos médicos o psicológicos.`;

// Pide el plan a la IA. Si falla (sin configurar, sin red, límite), devuelve el plan local con `source:'local'`.
export async function coachPlan(facts,{useAi=false,askFn=ask}={}){
  const local=localPlan(facts);
  if(!useAi||!facts.topics.length)return {text:local,source:'local'};
  try{
    const out=await askFn([{role:'system',content:SYSTEM},{role:'user',content:JSON.stringify(facts)}],()=>{},{maxTokens:260,temperature:.3,timeoutMs:30000});
    const text=String(out||'').replace(/[*#`_]/g,'').trim().slice(0,700);
    return text.length>20?{text,source:'ai'}:{text:local,source:'local'};
  }catch{return {text:local,source:'local'}}
}
