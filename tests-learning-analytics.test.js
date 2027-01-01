import test from 'node:test';
import assert from 'node:assert/strict';

const memory=new Map();
globalThis.localStorage={getItem:key=>memory.get(key)||null,setItem:(key,value)=>memory.set(key,String(value)),removeItem:key=>memory.delete(key)};

const {course,courses}=await import('./src/data/course.js');
const engineering=courses.find(x=>x.id==='ingenieria-computacion');
const {st}=await import('./src/core/store.js');
const {lessons}=await import('./src/data/exercises.js');
const analytics=await import('./src/services/learning-analytics.js');
const reset=()=>{st.learning={version:4,events:[],lessonStats:{},programs:{},updatedAt:null}};
const mixed={id:'mixed-program',name:'Programa de prueba',units:[
  {...course.units[0],subjectId:'conteo',subjectName:'Conteo y sentido numérico'},
  {...engineering.units[0],subjectId:'calculo',subjectName:'Cálculo diferencial e integral'}
]};

test('los programas activos contienen lecciones reales y los IDs de lección permanecen estables',()=>{
  for(const program of courses){
    const ids=analytics.courseLessonIds(program);assert.ok(ids.length>0,`Programa vacío: ${program.id}`);
    for(const id of ids)assert.ok((lessons[id]||[]).length,`Falta banco para ${id}`);
  }
});

test('cada intento se guarda automáticamente por lección, sin texto de respuestas ni dominio por microhabilidad',()=>{
  reset();
  const before=analytics.getLessonStats(course.id,'sn1');assert.equal(before.attempts,0);
  analytics.recordAttempt({courseId:course.id,unitId:'conteo',unitNumber:1,sectionId:'conteo',sectionNumber:1,sectionTitle:'Sentido numérico y conteo',subjectId:'conteo',lessonId:'sn1',sessionId:'s1',exerciseId:'sn1:0',correct:true,attemptNo:1,responseMs:2200,type:'mc'});
  analytics.recordAttempt({courseId:course.id,lessonId:'sn1',sessionId:'s1',exerciseId:'sn1:1',correct:false,attemptNo:1,responseMs:4200,type:'mc'});
  const after=analytics.getLessonStats(course.id,'sn1');
  assert.equal(after.attempts,2);assert.equal(after.correct,1);assert.equal(after.wrong,1);assert.equal(after.firstTryAccuracy,50);assert.ok(after.averageResponseMs>0);
  const event=st.learning.events[0];assert.match(event.eventId,/^[0-9a-f-]{36}$/i);assert.equal(event.courseId,'preescolar');assert.equal(event.responseMs,2200);
  assert.equal('answerText' in event,false);assert.equal('email' in event,false);assert.equal('skillId' in event,false);
  assert.equal(st.learning.programs.preescolar.attempts,2);
});

test('Rust normaliza los eventos y mantiene el historial local dentro del límite',()=>{
  reset();
  analytics.recordAttempt({
    courseId:'normalized',lessonId:'lesson',unitNumber:'0',sectionNumber:'2',
    sessionId:'session',exerciseId:'exercise',correct:false,attemptNo:'0',
    responseMs:700000,mode:'unknown',type:'mc',answerText:'no guardar'
  });
  const [event]=st.learning.events;
  assert.equal(event.unitNumber,null);
  assert.equal(event.sectionNumber,2);
  assert.equal(event.attemptNo,1);
  assert.equal(event.responseMs,600000);
  assert.equal(event.mode,'lesson');
  assert.equal('answerText' in event,false);

  st.learning.events=Array.from({length:5000},(_,index)=>({eventId:`old-${index}`}));
  analytics.recordHint({courseId:'normalized',lessonId:'lesson',sessionId:'session'});
  assert.equal(st.learning.events.length,5000);
  assert.equal(st.learning.events[0].eventId,'old-1');
  assert.equal(st.learning.events.at(-1).kind,'hint');
});

test('las pistas y la finalización se registran a nivel de lección',()=>{
  reset();
  analytics.recordHint({lessonId:'sn1',courseId:course.id,sessionId:'s2'});
  analytics.recordLessonCompleted({courseId:course.id,unitId:'conteo',unitNumber:1,sectionId:'conteo',sectionNumber:1,sectionTitle:'Conteo',subjectId:'conteo',lessonId:'sn1',sessionId:'s2',questionCount:4,firstTryCorrect:3,accuracy:75,durationMs:35000});
  const stat=analytics.getLessonStats(course.id,'sn1');assert.equal(stat.hints,1);assert.equal(stat.completedSessions,1);assert.equal(stat.lessonSessions,1);assert.equal(stat.averageLessonDurationMs,35000);
});

test('Practicar agrupa las distintas lecciones en una materia completa: Conteo o Cálculo',()=>{
  reset();
  analytics.recordAttempt({courseId:mixed.id,lessonId:'sn1',exerciseId:'sn1:0',correct:false,attemptNo:1,responseMs:4000});
  analytics.recordAttempt({courseId:mixed.id,lessonId:'sn1',exerciseId:'sn1:1',correct:false,attemptNo:1,responseMs:4000});
  analytics.recordAttempt({courseId:mixed.id,lessonId:'derivadas-1',exerciseId:'derivadas-1:0',correct:true,attemptNo:1,responseMs:1200});
  const report=analytics.getCourseSubjectReport(mixed);
  assert.equal(report.totalSubjects,2);assert.equal(report.activeSubjects,2);
  assert.equal(report.subjects[0].subjectId,'conteo');
  assert.equal(report.subjects[1].subjectId,'calculo');
  assert.equal(report.subjects[0].firstTryAccuracy,0);assert.equal(report.subjects[1].firstTryAccuracy,100);
});

test('el plan recomienda materias completas según actividad, no diagnósticos por habilidad',()=>{
  reset();
  for(let i=0;i<4;i++)analytics.recordAttempt({courseId:mixed.id,lessonId:'sn1',exerciseId:`sn1:${i}`,correct:false,attemptNo:1,responseMs:6000});
  for(let i=0;i<4;i++)analytics.recordAttempt({courseId:mixed.id,lessonId:'derivadas-1',exerciseId:`derivadas-1:${i}`,correct:true,attemptNo:1,responseMs:1100});
  const plan=analytics.buildPracticePlan(mixed,lessons,5);
  assert.equal(plan[0].subjectId,'conteo');assert.equal(plan[1].subjectId,'calculo');
  assert.ok(plan[0].lessonIds.includes('sn1'));
});

test('un repaso de Cálculo solo selecciona ejercicios de las lecciones de Cálculo',()=>{
  reset();
  const set=analytics.buildSubjectPracticeSet(engineering,lessons,'calculo',10);
  assert.ok(set.length>0&&set.length<=10);assert.ok(set.every(x=>x._lessonId&&analytics.courseLessonIds(engineering).includes(x._lessonId)));
  assert.ok(set.every(x=>x._lessonId!=='sn1'));
});

test('las estadísticas de una lección sirven al tutor sin diagnosticar temas individuales',()=>{
  reset();analytics.recordAttempt({courseId:engineering.id,lessonId:'derivadas-1',correct:true,attemptNo:1,responseMs:1800});
  const report=analytics.getCourseSubjectReport(engineering);
  assert.equal(report.subjects[0].subjectId,'calculo');assert.equal(report.subjects[0].attempts,1);assert.equal(report.subjects[0].firstTryAccuracy,100);
});

test('la exportación agrupa datos por lección y no contiene identidad ni respuestas literales',()=>{
  reset();analytics.recordAttempt({courseId:course.id,lessonId:'sn1',exerciseId:'sn1:0',correct:false,attemptNo:1,responseMs:3500});
  const exported=analytics.exportLearningData();assert.equal(exported.schemaVersion,4);assert.ok(Array.isArray(exported.events));assert.ok(exported.lessonStats);
  const json=JSON.stringify(exported);assert.ok(!json.includes('answerText'));assert.ok(!json.includes('email'));assert.ok(!json.includes('password'));assert.ok(!json.includes('skillId'));
});

test('la migración v3 reconstruye agregados por lección sin duplicar programa ni tiempos históricos de repaso',()=>{
  st.learning={version:3,events:[
    {kind:'answer',courseId:'preescolar',lessonId:'sn1',exerciseId:'sn1:0',correct:true,attemptNo:1,responseMs:1000,at:1000},
    {kind:'lesson_completed',courseId:'preescolar',lessonId:'sn1',durationMs:12000,mode:'lesson',at:1100},
    {kind:'lesson_completed',courseId:'preescolar',lessonId:'sn1',durationMs:99000,mode:'practice',at:1200}
  ],programs:{preescolar:{attempts:1,correct:1,wrong:0,hints:0,completedLessons:1,lastAt:1100}},updatedAt:1200};
  const stat=analytics.getLessonStats('preescolar','sn1');
  assert.equal(st.learning.version,4);assert.equal(stat.attempts,1);assert.equal(st.learning.programs.preescolar.attempts,1);
  assert.equal(stat.averageLessonDurationMs,12000);assert.equal(stat.lessonDurationSamples,1);
});
