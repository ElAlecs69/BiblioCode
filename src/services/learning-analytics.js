// Analítica educativa centrada en lecciones completas.
// BiblioCode califica cada ejercicio localmente y registra señales agregadas;
// no solicita diagnósticos, no envía respuestas a una IA y no exige pruebas aparte.
import {st} from '../core/store.js';
import {appendLearningEventState, applyLearningEvent as applyLearningEventWasm, buildLearningEvent as buildLearningEventWasm,
  buildPracticePlan as buildPracticePlanWasm,
  buildWeaknessPlan as buildWeaknessPlanWasm,
  courseOutline as courseOutlineWasm,
  courseReports as courseReportsWasm,
  lessonStatistics as lessonStatisticsWasm,
  rankExercises as rankExercisesWasm,
  rebuildLearningRollups as rebuildLearningRollupsWasm,
  trimLearningHistory as trimLearningHistoryWasm} from '../wasm/client-logic.js';

const MAX_EVENTS=5000;
const now=()=>Date.now();
const eventId=()=>globalThis.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&3|8)).toString(16)});
const cleanId=s=>String(s||'').slice(0,180);
const lessonKey=(courseId,lessonId)=>`${cleanId(courseId)}::${cleanId(lessonId)}`;
const emptyLesson=()=>({attempts:0,correct:0,wrong:0,firstTryAttempts:0,firstTryCorrect:0,hints:0,
  totalResponseMs:0,responseSamples:0,totalLessonDurationMs:0,lessonDurationSamples:0,uniqueExercises:[],completedSessions:0,practiceSessions:0,
  lessonSessions:0,lastAt:null,lastCompletedAt:null,recent:[]});
const emptyProgram=()=>({attempts:0,correct:0,wrong:0,hints:0,completedLessons:0,lastAt:null});

function applyEventToRollup(l,event,{updateProgram=true}={}){
  if(!event.lessonId||!event.courseId)return;
  const key=lessonKey(event.courseId,event.lessonId),program=l.programs[event.courseId];
  const updated=applyLearningEventWasm({
    lesson:l.lessonStats[key]||emptyLesson(),program:program||emptyProgram(),
    event,now:now(),updateProgram
  });
  l.lessonStats[key]=updated.lesson;
  if(updateProgram)l.programs[event.courseId]=updated.program;
}

function ensure(){
  if(!st.learning||typeof st.learning!=='object')st.learning={version:4,events:[],lessonStats:{},programs:{},updatedAt:null};
  const l=st.learning;l.events=Array.isArray(l.events)?l.events:[];l.programs=l.programs||{};
  if(l.version<4||!l.lessonStats){
    const hadProgramRollups=Object.keys(l.programs).length>0;
    // Reconstruye agregados por lección sin duplicar contadores de programas ya existentes.
    // Las duraciones de repasos v3 no se migran: antes se asignaba el tiempo total del
    // conjunto a cada lección incluida y podía duplicarse. Las nuevas sesiones ya son exactas.
    const rebuilt=rebuildLearningRollupsWasm({events:l.events,programs:l.programs,now:now(),updateProgram:!hadProgramRollups});
    l.lessonStats=rebuilt.lessonStats;l.programs=rebuilt.programs;
    l.version=4;
  }
  return l;
}

function addEvent(event){
  const at=now(),id=eventId();
  const rust=appendLearningEventState({
    learning:st.learning||null,
    event,eventId:id,at,now:at
  });
  if(rust){
    if(!rust.added)return null;
    st.learning=rust.learning;
    return rust.event;
  }

  // Compatibilidad temporal mientras se sirve el WASM versionado anterior.
  const saved=buildLearningEventWasm({...event,eventId:id,at});
  if(!saved)return null;
  const l=ensure();
  l.events.push(saved);
  if(l.events.length>MAX_EVENTS)l.events=trimLearningHistoryWasm(l.events);
  applyEventToRollup(l,saved);l.updatedAt=saved.at;return saved;
}

export function recordAttempt(input={}){
  const {courseId,lessonId}=input;
  const event=addEvent({...input,kind:'answer'});
  return event?getLessonStats(courseId,lessonId):null;
}

export function recordHint({lessonId,courseId,sessionId}={}){
  return addEvent({kind:'hint',lessonId,courseId,sessionId});
}

export function recordLessonCompleted(input={}){
  const {courseId,lessonId}=input;
  return addEvent({...input,kind:'lesson_completed'});
}

export function courseLessonIds(course){
  return courseOutline(course).lessonIds.slice();
}

function lessonLocation(course,lessonId){
  const location=courseOutline(course).locations.get(lessonId);
  return location||{unitId:'',unitNumber:null,sectionNumber:null,sectionTitle:'',subjectName:course?.name||'',nodeId:'',title:lessonId,index:1,nodeLessonCount:1};
}

const courseOutlines=new WeakMap();
function courseOutline(course){
  if(!course||typeof course!=='object')return{lessonIds:[],locations:new Map()};
  let outline=courseOutlines.get(course);
  if(!outline){
    const extracted=courseOutlineWasm(course);
    outline={lessonIds:extracted.lessonIds,locations:new Map(extracted.locations.map(location=>[location.lessonId,location]))};
    courseOutlines.set(course,outline);
  }
  return outline;
}

export function getLessonStats(courseId,lessonId){
  const s=ensure().lessonStats[lessonKey(courseId,lessonId)]||emptyLesson();
  const result=lessonStatisticsWasm({stats:s,courseId,lessonId,now:now()});
  if(courseId===undefined)delete result.courseId;
  if(lessonId===undefined)delete result.lessonId;
  return result;
}

function courseReports(course){
  const learning=ensure(),lessons=courseLessonIds(course).map(lessonId=>({
    lessonId,...lessonLocation(course,lessonId),...getLessonStats(course.id,lessonId)
  }));
  return courseReportsWasm({course,lessons,updatedAt:learning.updatedAt,now:now()});
}
function getCourseLessonReport(course){return courseReports(course).lessonReport}

// Practicar presenta materias/módulos completos, no diagnósticos por habilidad.
export function getCourseSubjectReport(course){return courseReports(course).subjectReport}

export function buildPracticePlan(course,bank,limit=5){
  const subjects=getCourseSubjectReport(course).subjects;
  const playableLessonIds=[...new Set(subjects.flatMap(subject=>subject.lessonIds)
    .filter(id=>Array.isArray(bank?.[id])&&bank[id].length))];
  return buildPracticePlanWasm({subjects,playableLessonIds,limit});
}

// Puntos débiles: temas (nodos del camino) donde hubo errores al primer intento, reintentos, dependencia de pistas o que ya toca repasar.
// Solo se consideran temas con actividad real; se ordenan del más débil al más fuerte.
export function buildWeaknessPlan(course,bank,limit=5){
  const lessons=getCourseLessonReport(course).lessons;
  const playableLessonIds=[...new Set(lessons.filter(row=>Array.isArray(bank?.[row.lessonId])&&bank[row.lessonId].length)
    .map(row=>row.lessonId))];
  return buildWeaknessPlanWasm({lessons,playableLessonIds,limit});
}

export function buildSubjectPracticeSet(course,bank,subjectId,limit=10){
  let subject=getCourseSubjectReport(course).subjects.find(x=>x.subjectId===subjectId);
  // Permite iniciar una práctica manual de una materia aún sin historial; las
  // recomendaciones automáticas, en cambio, solo se ordenan con actividad real.
  if(!subject){
    const units=(course?.units||[]).filter(unit=>(unit.subjectId||unit.id)===subjectId);
    if(!units.length)return [];
    const lessonIds=[...new Set(units.flatMap(unit=>(unit.nodes||[]).filter(node=>node.kind!=='boss'&&node.kind!=='intro').flatMap(node=>node.lessons||[node.lessonId]).filter(Boolean)))];
    subject={subjectId,lessonIds};
  }
  return rankExercises(course,bank,subject.lessonIds,limit);
}

function rankExercises(course,bank,lessonIds,limit){
  const learning=ensure();
  return rankExercisesWasm({
    courseId:course.id,bank,lessonIds,events:learning.events,now:now(),limit
  });
}

export const buildLessonsPracticeSet=(course,bank,lessonIds,limit=10)=>rankExercises(course,bank,lessonIds||[],limit);

export function exportLearningData(){
  const l=ensure();return {application:'BiblioCode',schemaVersion:4,exportedAt:new Date().toISOString(),
    privacy:'Registra actividad por lección; no guarda texto literal de respuestas, nombres ni correos.',
    events:l.events,lessonStats:l.lessonStats,programs:l.programs};
}
