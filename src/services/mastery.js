// Modelo del estudiante para «Practicar» (ciencia de datos). Todo corre en el dispositivo, sobre los eventos que ya registra
// learning-analytics.js (acierto al primer intento, tiempo de respuesta, pistas, fechas). No usa ni envía el texto de las respuestas.
//
// Por cada LECCIÓN se estiman tres cosas, cada una con un método clásico y explicable:
//  1. Dominio · Bayesian Knowledge Tracing (BKT): probabilidad de que el estudiante SEPA el tema, actualizada con cada primer intento
//     (acertar sube la probabilidad; fallar la baja; el «adivinar» depende del tipo de ejercicio: opción múltiple adivina más que escribir).
//  2. Olvido · curva de retención con vida media h (como en regresión de vida media / repetición espaciada): recall = 2^(−días / h).
//     h crece cuando repasas con éxito (más si dejaste que se olvidara un poco: efecto de espaciado) y se reduce si fallas.
//  3. Fluidez · tu tiempo en respuestas acertadas al primer intento, comparado con TU mediana global (no con la de otras personas).
// Fuerza = dominio × retención. La prioridad de repaso combina la brecha de fuerza, fluidez, pistas, tendencia, falta de evidencia y atraso.
// Un compositor de sesiones mezcla puntos débiles, repasos que tocan y exploración, intercalando temas (práctica intercalada).
import {courseLessonIds} from './learning-analytics.js';
import {bktUpdate as bktUpdateWasm, daysUntilRecall as daysUntilRecallWasm,
  buildTopics as buildTopicsWasm, lessonModels as lessonModelsWasm,
  composeSession as composeSessionWasm, nextHalfLife as nextHalfLifeWasm,
  recallAt as recallAtWasm, summarize as summarizeWasm,
  arrangeExercises as arrangeExercisesWasm, weakTopics as weakTopicsWasm,
  dueTopics as dueTopicsWasm} from '../wasm/client-logic.js';

export const MODEL_VERSION='bkt-hl-v1';

// ───────────── parámetros ─────────────
const BKT={prior:.3,learn:.12,slip:.1};
const RETAIN_AT=.7;

// ───────────── piezas del modelo (puras) ─────────────
export function bktUpdate(p,correct,guess=.2,{learn,slip}=BKT){
  return bktUpdateWasm(p,correct,guess,learn,slip);
}
// Vida media tras una sesión de repaso con `n` primeros intentos y `ok` aciertos; `gapDays` desde la sesión anterior.
export function nextHalfLife(h,{n,ok},gapDays){
  return nextHalfLifeWasm(h,n,ok,gapDays);
}
export const recallAt=(h,days)=>recallAtWasm(h,days);
export const daysUntilRecall=(h,target=RETAIN_AT)=>daysUntilRecallWasm(h,target);

// ───────────── modelo por lección ─────────────
// events: eventos de learning-analytics (answer/hint/lesson_completed) del curso; devuelve Map(lessonId → modelo)
export function lessonModels(events,courseId,{now=Date.now()}={}){
  const models=lessonModelsWasm(events||[],courseId,now);
  return new Map(models.map(model=>[model.lessonId,model]));
}

// ───────────── temas (nodos del camino) ─────────────
export function buildTopics(course,bank,events,{now=Date.now()}={}){
  return buildTopicsWasm(course,bank,events||[],now);
}
// Un tema es «punto débil» si su prioridad es alta y hay evidencia suficiente (no se acusa a nadie con 1 respuesta).
export const weakTopics=(topics,limit=5)=>weakTopicsWasm(topics,limit);
export const dueTopics=topics=>dueTopicsWasm(topics);

// Panorama general: retención media hoy y proyectada si no repasas (curva de olvido a 7 días).
export function summarize(course,bank,events,{now=Date.now()}={}){
  return summarizeWasm(course,bank,events||[],now);
}

export function composeSession(course,bank,events,{size=10,now=Date.now(),rand=Math.random,completed={}}={}){
  const answers=events||[];
  if(!answers.some(event=>event.kind==='answer'&&event.courseId===course.id&&event.attemptNo===1&&event.lessonId))return [];
  const chosen=composeSessionWasm({
    course,bank,events:answers,size,now,completed,
    lessonIds:courseLessonIds(course),
    randomSeed:rand(),
  });
  return arrange(chosen);
}
// Calentamiento fácil primero y después de más difícil a más fácil, sin dos ejercicios seguidos de la misma lección si se puede evitar.
export function arrange(list){
  return arrangeExercisesWasm(list);
}
