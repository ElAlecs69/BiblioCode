// Analítica educativa centrada en lecciones completas.
// BiblioCode califica cada ejercicio localmente y registra señales agregadas;
// no solicita diagnósticos, no envía respuestas a una IA y no exige pruebas aparte.
import {st} from '../core/store.js';
import {applyLearningEvent as applyLearningEventWasm,
  buildPracticePlan as buildPracticePlanWasm,
  buildWeaknessPlan as buildWeaknessPlanWasm,
  courseReports as courseReportsWasm,
  lessonStatistics as lessonStatisticsWasm,
  rankExercises as rankExercisesWasm,
  rebuildLearningRollups as rebuildLearningRollupsWasm} from '../wasm/client-logic.js';

const MAX_EVENTS=5000;
const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
const now=()=>Date.now();
const cleanId=s=>String(s||'').slice(0,180);
const eventId=()=>globalThis.crypto?.randomUUID?.()||'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return (c==='x'?r:(r&3|8)).toString(16)});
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
  const l=ensure(),saved={eventId:eventId(),at:now(),...event};
  l.events.push(saved);if(l.events.length>MAX_EVENTS)l.events.splice(0,l.events.length-MAX_EVENTS);
  applyEventToRollup(l,saved);l.updatedAt=saved.at;return saved;
}

export function recordAttempt({courseId,unitId,unitNumber,sectionId,sectionNumber,sectionTitle,subjectId,lessonId,sessionId,exerciseId,correct,attemptNo=1,responseMs=0,mode='lesson',type='mc'}={}){
  if(!courseId||!lessonId)return null;
  const at=now();
  const event=addEvent({kind:'answer',courseId:cleanId(courseId),unitId:cleanId(unitId),unitNumber:Number(unitNumber)||null,
    sectionId:cleanId(sectionId),sectionNumber:Number(sectionNumber)||null,sectionTitle:cleanId(sectionTitle),subjectId:cleanId(subjectId),
    lessonId:cleanId(lessonId),sessionId:cleanId(sessionId),exerciseId:cleanId(exerciseId),correct:!!correct,
    attemptNo:Math.max(1,Number(attemptNo)||1),responseMs:clamp(Number(responseMs)||0,0,600000),
    mode:mode==='practice'?'practice':'lesson',type:cleanId(type)});
  return getLessonStats(courseId,lessonId);
}

export function recordHint({lessonId,courseId,sessionId}={}){
  if(!lessonId||!courseId)return null;
  return addEvent({kind:'hint',lessonId:cleanId(lessonId),courseId:cleanId(courseId),sessionId:cleanId(sessionId)});
}

export function recordLessonCompleted({courseId,unitId,unitNumber,sectionId,sectionNumber,sectionTitle,subjectId,lessonId,sessionId,questionCount=0,firstTryCorrect=0,accuracy=0,durationMs=0,mode='lesson'}={}){
  if(!courseId||!lessonId)return null;
  return addEvent({kind:'lesson_completed',courseId:cleanId(courseId),unitId:cleanId(unitId),unitNumber:Number(unitNumber)||null,
    sectionId:cleanId(sectionId),sectionNumber:Number(sectionNumber)||null,sectionTitle:cleanId(sectionTitle),subjectId:cleanId(subjectId),
    lessonId:cleanId(lessonId),sessionId:cleanId(sessionId),questionCount:Math.max(0,Number(questionCount)||0),
    firstTryCorrect:Math.max(0,Number(firstTryCorrect)||0),accuracy:clamp(Number(accuracy)||0,0,100),
    durationMs:clamp(Number(durationMs)||0,0,7200000),mode:mode==='practice'?'practice':'lesson'});
}

export function courseLessonIds(course){
  const ids=[];
  for(const unit of course?.units||[])for(const node of unit.nodes||[]){
    if(node.kind==='boss'||node.kind==='intro')continue;
    for(const id of node.lessons||[node.lessonId])if(id&&!ids.includes(id))ids.push(id);
  }
  return ids;
}

function lessonLocation(course,lessonId){
  for(const unit of course?.units||[])for(const node of unit.nodes||[]){
    if(node.kind==='boss'||node.kind==='intro')continue;
    const ids=node.lessons||[node.lessonId],index=ids.indexOf(lessonId);
    if(index<0)continue;
    const suffix=ids.length>1?` · Lección ${index+1} de ${ids.length}`:'';
    return {unitId:unit.id,unitNumber:unit.n,sectionNumber:unit.section,sectionTitle:unit.title,
      subjectId:unit.subjectId||unit.id,subjectName:unit.subjectName||unit.subjectId||course?.name||'',nodeId:node.id,title:(node.title||unit.title)+suffix,index:index+1,nodeLessonCount:ids.length};
  }
  return {unitId:'',unitNumber:null,sectionNumber:null,sectionTitle:'',subjectName:course?.name||'',nodeId:'',title:lessonId,index:1,nodeLessonCount:1};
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
