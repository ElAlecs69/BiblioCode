// Analítica educativa centrada en lecciones completas.
// BiblioCode califica cada ejercicio localmente y registra señales agregadas;
// no solicita diagnósticos, no envía respuestas a una IA y no exige pruebas aparte.
import {st} from '../core/store.js';

const MAX_EVENTS=5000,MAX_UNIQUE=500,MAX_RECENT=60;
const DAY=86400000;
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
  const key=lessonKey(event.courseId,event.lessonId),s=l.lessonStats[key] ||= emptyLesson();
  const p=updateProgram?(l.programs[event.courseId] ||= emptyProgram()):null;
  const at=Number(event.at)||now();s.lastAt=Math.max(s.lastAt||0,at);if(p)p.lastAt=Math.max(p.lastAt||0,at);
  if(event.kind==='answer'){
    s.attempts++;if(p)p.attempts++;
    if(event.correct){s.correct++;if(p)p.correct++}else{s.wrong++;if(p)p.wrong++}
    if(Number(event.attemptNo)===1){s.firstTryAttempts++;if(event.correct)s.firstTryCorrect++}
    const ms=clamp(Number(event.responseMs)||0,0,600000);s.totalResponseMs+=ms;s.responseSamples++;
    const exerciseId=cleanId(event.exerciseId);
    if(exerciseId&&!s.uniqueExercises.includes(exerciseId)){s.uniqueExercises.push(exerciseId);if(s.uniqueExercises.length>MAX_UNIQUE)s.uniqueExercises.shift()}
    s.recent.push({at,correct:!!event.correct,attemptNo:Math.max(1,Number(event.attemptNo)||1),responseMs:ms,mode:event.mode==='practice'?'practice':'lesson'});
    if(s.recent.length>MAX_RECENT)s.recent.shift();
  }else if(event.kind==='hint'){
    s.hints++;if(p)p.hints++;
  }else if(event.kind==='lesson_completed'){
    s.completedSessions++;
    if(event.mode==='practice')s.practiceSessions++;else{s.lessonSessions++;if(p)p.completedLessons++}
    const duration=clamp(Number(event.durationMs)||0,0,7200000);
    if(duration>0){s.totalLessonDurationMs+=duration;s.lessonDurationSamples++;}
    s.lastCompletedAt=Math.max(s.lastCompletedAt||0,at);
  }
}

function ensure(){
  if(!st.learning||typeof st.learning!=='object')st.learning={version:4,events:[],lessonStats:{},programs:{},updatedAt:null};
  const l=st.learning;l.events=Array.isArray(l.events)?l.events:[];l.programs=l.programs||{};
  if(l.version<4||!l.lessonStats){
    const hadProgramRollups=Object.keys(l.programs).length>0;
    l.lessonStats={};
    // Reconstruye agregados por lección sin duplicar contadores de programas ya existentes.
    // Las duraciones de repasos v3 no se migran: antes se asignaba el tiempo total del
    // conjunto a cada lección incluida y podía duplicarse. Las nuevas sesiones ya son exactas.
    for(const e of l.events){
      const migrated=e.kind==='lesson_completed'&&e.mode==='practice'?{...e,durationMs:0}:e;
      applyEventToRollup(l,migrated,{updateProgram:!hadProgramRollups});
    }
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
  const firstTryAccuracy=s.firstTryAttempts?Math.round(s.firstTryCorrect/s.firstTryAttempts*100):null;
  const retryCount=Math.max(0,s.attempts-s.firstTryAttempts);
  const retryRate=s.attempts?Math.round(retryCount/s.attempts*100):0;
  const accuracy=s.attempts?Math.round(s.correct/s.attempts*100):null;
  const averageResponseMs=s.responseSamples?Math.round(s.totalResponseMs/s.responseSamples):0;
  const averageLessonDurationMs=s.lessonDurationSamples?Math.round(s.totalLessonDurationMs/s.lessonDurationSamples):0;
  const lastAt=s.lastAt||null,ageDays=lastAt?Math.max(0,(now()-lastAt)/DAY):null;
  const intervalDays=firstTryAccuracy==null?3:firstTryAccuracy<55?1:firstTryAccuracy<70?2:firstTryAccuracy<85?4:firstTryAccuracy<93?7:14;
  const reviewDueAt=lastAt?lastAt+intervalDays*DAY:null;
  const overdue=!!reviewDueAt&&reviewDueAt<=now();
  const hintRate=s.attempts?Math.min(1,s.hints/s.attempts):0;
  const errorRate=firstTryAccuracy==null?.5:1-firstTryAccuracy/100;
  const ageBoost=ageDays==null?0:clamp(ageDays/Math.max(intervalDays,1),0,1)*.18;
  const dataBoost=s.firstTryAttempts<3?.04:0;
  const priority=clamp(errorRate*.58+(retryRate/100)*.18+hintRate*.08+ageBoost+dataBoost,0,1);
  let reason='Repaso de mantenimiento';
  if(firstTryAccuracy!=null&&firstTryAccuracy<65)reason='Hubo varios errores al primer intento';
  else if(retryRate>=25)reason='Algunos ejercicios necesitaron varios intentos';
  else if(overdue)reason='Ha pasado el intervalo recomendado para repasar';
  else if(s.hints>0)reason='Conviene reforzar la práctica independiente';
  return {courseId,lessonId,attempts:s.attempts,correct:s.correct,wrong:s.wrong,firstTryAttempts:s.firstTryAttempts,
    firstTryCorrect:s.firstTryCorrect,firstTryAccuracy,accuracy,retryCount,retryRate,hints:s.hints,
    uniqueExercises:s.uniqueExercises.length,averageResponseMs,averageLessonDurationMs,totalLessonDurationMs:s.totalLessonDurationMs,
    lessonDurationSamples:s.lessonDurationSamples,lastAt,lastCompletedAt:s.lastCompletedAt||null,
    completedSessions:s.completedSessions,lessonSessions:s.lessonSessions,practiceSessions:s.practiceSessions,
    ageDays:ageDays==null?null:Math.floor(ageDays),reviewDueAt,overdue,priority,reason,recent:s.recent.slice(-10)};
}

function getCourseLessonReport(course){
  const ids=courseLessonIds(course),lessons=ids.map(lessonId=>({lessonId,...lessonLocation(course,lessonId),...getLessonStats(course.id,lessonId)}));
  const active=lessons.filter(x=>x.attempts>0),attempts=active.reduce((n,x)=>n+x.attempts,0),correct=active.reduce((n,x)=>n+x.correct,0),wrong=active.reduce((n,x)=>n+x.wrong,0);
  const firstTryAttempts=active.reduce((n,x)=>n+x.firstTryAttempts,0),firstTryCorrect=active.reduce((n,x)=>n+x.firstTryCorrect,0);
  const responseTotal=active.reduce((n,x)=>n+x.averageResponseMs*x.attempts,0);
  const lessonDurationTotal=active.reduce((n,x)=>n+x.totalLessonDurationMs,0),lessonDurationSamples=active.reduce((n,x)=>n+x.lessonDurationSamples,0);
  return {program:course?.name||'Programa actual',programId:course?.id||'',totalLessons:lessons.length,activeLessons:active.length,
    attempts,correct,wrong,accuracy:attempts?Math.round(correct/attempts*100):null,
    firstTryAttempts,firstTryCorrect,firstTryAccuracy:firstTryAttempts?Math.round(firstTryCorrect/firstTryAttempts*100):null,
    averageResponseMs:attempts?Math.round(responseTotal/attempts):0,
    averageLessonDurationMs:lessonDurationSamples?Math.round(lessonDurationTotal/lessonDurationSamples):0,
    hints:active.reduce((n,x)=>n+x.hints,0),completedSessions:active.reduce((n,x)=>n+x.completedSessions,0),
    lastActivityAt:active.reduce((n,x)=>Math.max(n,x.lastAt||0),0)||null,
    lessons:active.sort((a,b)=>b.priority-a.priority||((a.lastAt||0)-(b.lastAt||0))),
    updatedAt:ensure().updatedAt};
}

// Practicar presenta materias/módulos completos (p. ej., Cálculo o Conteo),
// no competencias microscópicas ni diagnósticos separados por tema.
export function getCourseSubjectReport(course){
  const report=getCourseLessonReport(course),groups=new Map();
  for(const unit of course?.units||[]){
    const subjectId=unit.subjectId||unit.id,subjectName=unit.subjectName||subjectId;
    if(!groups.has(subjectId))groups.set(subjectId,{subjectId,subjectName,unitNumber:unit.n,lessons:new Set(),sections:new Set()});
    const group=groups.get(subjectId);group.sections.add(unit.title);
    for(const node of unit.nodes||[]){
      if(node.kind==='boss'||node.kind==='intro')continue;
      for(const id of node.lessons||[node.lessonId])if(id)group.lessons.add(id);
    }
  }
  const subjects=[...groups.values()].map(group=>{
    const rows=[...group.lessons].map(id=>report.lessons.find(x=>x.lessonId===id)||{...getLessonStats(course.id,id),lessonId:id});
    const active=rows.filter(x=>x.attempts>0),attempts=active.reduce((n,x)=>n+x.attempts,0),correct=active.reduce((n,x)=>n+x.correct,0),wrong=active.reduce((n,x)=>n+x.wrong,0);
    const firstTryAttempts=active.reduce((n,x)=>n+x.firstTryAttempts,0),firstTryCorrect=active.reduce((n,x)=>n+x.firstTryCorrect,0);
    const responseTotal=active.reduce((n,x)=>n+x.averageResponseMs*x.attempts,0),hints=active.reduce((n,x)=>n+x.hints,0);
    const lessonDurationTotal=active.reduce((n,x)=>n+x.totalLessonDurationMs,0),lessonDurationSamples=active.reduce((n,x)=>n+x.lessonDurationSamples,0);
    const lastAt=active.reduce((n,x)=>Math.max(n,x.lastAt||0),0)||null;
    const retryCount=Math.max(0,attempts-firstTryAttempts),retryRate=attempts?Math.round(retryCount/attempts*100):0;
    const firstTryAccuracy=firstTryAttempts?Math.round(firstTryCorrect/firstTryAttempts*100):null;
    const ageDays=lastAt?Math.max(0,(now()-lastAt)/DAY):null;
    const interval=firstTryAccuracy==null?3:firstTryAccuracy<55?1:firstTryAccuracy<70?2:firstTryAccuracy<85?4:firstTryAccuracy<93?7:14;
    const overdue=!!lastAt&&lastAt+interval*DAY<=now();
    const errorRate=firstTryAccuracy==null?.5:1-firstTryAccuracy/100;
    const ageBoost=ageDays==null?0:clamp(ageDays/Math.max(interval,1),0,1)*.18;
    const priority=clamp(errorRate*.58+(retryRate/100)*.18+(attempts?Math.min(1,hints/attempts):0)*.08+ageBoost+(firstTryAttempts<3?.04:0),0,1);
    let reason='Repaso de mantenimiento';
    if(firstTryAccuracy!=null&&firstTryAccuracy<65)reason='La materia necesita más práctica al primer intento';
    else if(retryRate>=25)reason='En varios ejercicios hubo que reintentar';
    else if(overdue)reason='Ya toca volver a practicar esta materia';
    else if(hints>0)reason='Conviene reforzar la práctica independiente';
    return {subjectId:group.subjectId,subjectName:group.subjectName,unitNumber:group.unitNumber,sectionCount:group.sections.size,lessonCount:rows.length,
      activeLessons:active.length,lessonIds:[...group.lessons],attempts,correct,wrong,firstTryAttempts,firstTryCorrect,
      firstTryAccuracy,accuracy:attempts?Math.round(correct/attempts*100):null,retryCount,retryRate,hints,
      averageResponseMs:attempts?Math.round(responseTotal/attempts):0,
      averageLessonDurationMs:lessonDurationSamples?Math.round(lessonDurationTotal/lessonDurationSamples):0,
      lessonDurationSamples,lastAt,overdue,priority,reason};
  });
  const active=subjects.filter(x=>x.attempts>0),attempts=active.reduce((n,x)=>n+x.attempts,0),firstTryAttempts=active.reduce((n,x)=>n+x.firstTryAttempts,0),firstTryCorrect=active.reduce((n,x)=>n+x.firstTryCorrect,0),responseTotal=active.reduce((n,x)=>n+x.averageResponseMs*x.attempts,0);
  const lessonDurationTotal=active.reduce((n,x)=>n+x.averageLessonDurationMs*x.lessonDurationSamples,0),lessonDurationSamples=active.reduce((n,x)=>n+x.lessonDurationSamples,0);
  return {program:course?.name||'Programa actual',programId:course?.id||'',totalSubjects:subjects.length,activeSubjects:active.length,
    attempts,firstTryAccuracy:firstTryAttempts?Math.round(firstTryCorrect/firstTryAttempts*100):null,
    averageResponseMs:attempts?Math.round(responseTotal/attempts):0,
    averageLessonDurationMs:lessonDurationSamples?Math.round(lessonDurationTotal/lessonDurationSamples):0,subjects:active.sort((a,b)=>b.priority-a.priority||((a.lastAt||0)-(b.lastAt||0))),updatedAt:report.updatedAt};
}

export function buildPracticePlan(course,bank,limit=5){
  return getCourseSubjectReport(course).subjects.filter(subject=>subject.lessonIds.some(id=>Array.isArray(bank?.[id])&&bank[id].length))
    .sort((a,b)=>b.priority-a.priority||((a.lastAt||0)-(b.lastAt||0))).slice(0,Math.max(0,limit));
}

// Puntos débiles: temas (nodos del camino) donde hubo errores al primer intento, reintentos, dependencia de pistas o que ya toca repasar.
// Solo se consideran temas con actividad real; se ordenan del más débil al más fuerte.
export function buildWeaknessPlan(course,bank,limit=5){
  const groups=new Map();
  for(const x of getCourseLessonReport(course).lessons){
    if(!Array.isArray(bank?.[x.lessonId])||!bank[x.lessonId].length)continue;
    const key=x.nodeId||x.lessonId,g=groups.get(key)||{nodeId:key,title:String(x.title||x.lessonId).split(' · Lección')[0],lessonIds:[],attempts:0,firstTryAttempts:0,firstTryCorrect:0,retryCount:0,hints:0,overdue:false,priority:0,lastAt:0};
    g.lessonIds.push(x.lessonId);g.attempts+=x.attempts;g.firstTryAttempts+=x.firstTryAttempts;g.firstTryCorrect+=x.firstTryCorrect;
    g.retryCount+=x.retryCount;g.hints+=x.hints;g.overdue=g.overdue||x.overdue;g.priority=Math.max(g.priority,x.priority);g.lastAt=Math.max(g.lastAt,x.lastAt||0);
    groups.set(key,g);
  }
  return [...groups.values()].map(g=>{
    const firstTryAccuracy=g.firstTryAttempts?Math.round(g.firstTryCorrect/g.firstTryAttempts*100):null,retryRate=g.attempts?Math.round(g.retryCount/g.attempts*100):0,hintRate=g.attempts?g.hints/g.attempts:0;
    const weakness=firstTryAccuracy!=null&&firstTryAccuracy<75?'errors':retryRate>=25?'retries':hintRate>=.3?'hints':g.overdue&&firstTryAccuracy!=null&&firstTryAccuracy<90?'overdue':null;
    return {...g,firstTryAccuracy,retryRate,weakness};
  }).filter(g=>g.weakness).sort((a,b)=>b.priority-a.priority||a.lastAt-b.lastAt).slice(0,Math.max(0,limit));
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
  const l=ensure(),candidates=[];
  for(const lessonId of lessonIds){
    if(!Array.isArray(bank?.[lessonId]))continue;
    const history=l.events.filter(e=>e.kind==='answer'&&e.courseId===course.id&&e.lessonId===lessonId),stats=new Map();
    for(const e of history){const id=e.exerciseId||`${lessonId}:unknown`,s=stats.get(id)||{attempts:0,wrong:0,firstTryWrong:0,lastAt:0};s.attempts++;if(!e.correct)s.wrong++;if(e.attemptNo===1&&!e.correct)s.firstTryWrong++;s.lastAt=Math.max(s.lastAt,e.at||0);stats.set(id,s)}
    bank[lessonId].forEach((exercise,index)=>{
      const id=exercise.exerciseId||`${lessonId}:${index}`,s=stats.get(id)||{attempts:0,wrong:0,firstTryWrong:0,lastAt:0};
      const days=s.lastAt?Math.max(0,(now()-s.lastAt)/DAY):30;
      const priority=s.firstTryWrong*2+s.wrong*.7+Math.max(0,s.attempts-1)*.25+clamp(days/30,0,1)*.4;
      candidates.push({...exercise,_lessonId:lessonId,_exerciseIndex:index,_exerciseId:id,_reviewPriority:priority,_lastSeen:s.lastAt});
    });
  }
  return candidates.sort((a,b)=>b._reviewPriority-a._reviewPriority||a._lastSeen-b._lastSeen).slice(0,Math.max(1,limit))
    .map(({_reviewPriority,_lastSeen,...exercise})=>exercise);
}

export const buildLessonsPracticeSet=(course,bank,lessonIds,limit=10)=>rankExercises(course,bank,lessonIds||[],limit);

export function exportLearningData(){
  const l=ensure();return {application:'BiblioCode',schemaVersion:4,exportedAt:new Date().toISOString(),
    privacy:'Registra actividad por lección; no guarda texto literal de respuestas, nombres ni correos.',
    events:l.events,lessonStats:l.lessonStats,programs:l.programs};
}
