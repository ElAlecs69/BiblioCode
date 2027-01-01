// Entrenador de estudio: convierte el modelo del estudiante en un plan corto y accionable.
//  · Siempre hay un plan LOCAL (reglas sobre los números del modelo): funciona sin internet y sin IA.
//  · Si la persona lo pide, la IA del tutor redacta un plan más natural. A la IA se le envían SOLO cifras agregadas por tema
//    (porcentajes, días, conteos) y el nombre del tema del temario; nunca respuestas, texto escrito, nombre, correo ni identificadores.
import {ask} from './tutor.js';
import {buildCoachFacts,localStudyPlan} from '../wasm/client-logic.js';

export const WHY_TEXT={
  errors:'Fallas seguido al primer intento',forgetting:'Ya se te está olvidando',slow:'Aciertas, pero con mucho esfuerzo',
  hints:'Dependes de las pistas',declining:'Vas bajando últimamente',unsure:'Aún hay pocos datos: practica más'};
export const WHY_ICON={errors:'🎯',forgetting:'⏰',slow:'🐢',hints:'💡',declining:'📉',unsure:'🔎'};

// Hechos anonimizados (lo único que puede salir del dispositivo).
export const coachFacts=(topics,summary,theory={due:0,fresh:0})=>buildCoachFacts({topics,summary,theory});

// Plan local, determinista.
export function localPlan(facts){
  const plan=localStudyPlan(facts);
  if(typeof plan!=='string')throw new Error(plan?.error||'Rust devolvió un plan de estudio inválido.');
  return plan;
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
