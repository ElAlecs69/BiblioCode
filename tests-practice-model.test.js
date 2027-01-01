// Practicar: modelo del estudiante (BKT + olvido + fluidez), compositor de sesiones, teoría con repetición espaciada y entrenador.
import test from 'node:test';
import assert from 'node:assert/strict';
const mem={};globalThis.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=String(v)},removeItem:k=>{delete mem[k]}};
globalThis.document??={documentElement:{lang:'es'},addEventListener(){},getElementById(){return null}};
globalThis.window??=globalThis;
const {st}=await import('./src/core/store.js');
const {course}=await import('./src/data/course.js');
const {lessons}=await import('./src/data/exercises.js');
const {courseLessonIds}=await import('./src/services/learning-analytics.js');
const M=await import('./src/services/mastery.js');
const T=await import('./src/services/theory.js');
const C=await import('./src/services/study-coach.js');

const DAY=86400000,NOW=Date.UTC(2026,11,2,12);
const ids=courseLessonIds(course).filter(id=>Array.isArray(lessons[id])&&lessons[id].length>=3);
const ev=(lessonId,correct,{daysAgo=0,session='s1',i=0,ms=4000,hint=false,type='mc'}={})=>({kind:'answer',courseId:course.id,lessonId,sessionId:session,exerciseId:`${lessonId}:${i}`,correct,attemptNo:1,responseMs:ms,at:NOW-daysAgo*DAY,type});
const many=(lessonId,pattern,opts={})=>pattern.map((c,i)=>ev(lessonId,c,{...opts,i:i%3}));

test('BKT: acertar sube el dominio, fallar lo baja, y adivinar pesa menos al escribir',()=>{
  assert.ok(M.bktUpdate(.3,true,.25)>.3);assert.ok(M.bktUpdate(.5,false,.25)<.5);
  assert.ok(M.bktUpdate(.3,true,.05)>M.bktUpdate(.3,true,.25),'acertar una respuesta escrita dice más que una de opción múltiple');
});
test('vida media: el espaciado premia, el fallo la reduce y una sola respuesta no cambia nada',()=>{
  assert.ok(M.nextHalfLife(2,{n:5,ok:5},2)>M.nextHalfLife(2,{n:5,ok:5},0));
  assert.ok(M.nextHalfLife(4,{n:5,ok:1},3)<4);
  assert.equal(M.nextHalfLife(3,{n:1,ok:1},1),3);
  assert.ok(Math.abs(M.recallAt(5,5)-.5)<1e-12);assert.ok(Math.abs(M.daysUntilRecall(5,.5)-5)<1e-12);
});
test('lección dominada vs lección débil vs lección olvidada',()=>{
  const [good,bad,old]=ids,events=[
    ...many(good,[1,1,1,1,1,1,1,1].map(Boolean),{daysAgo:0}),
    ...many(bad,[0,0,1,0,0,1,0,0].map(Boolean),{daysAgo:0}),
    ...many(old,[1,1,1,1,1,1,1,1].map(Boolean),{daysAgo:40})];
  const m=M.lessonModels(events,course.id,{now:NOW});
  assert.ok(m.get(good).strength>.7&&!m.get(good).due);
  assert.ok(m.get(bad).strength<.4&&m.get(bad).priority>m.get(good).priority);
  assert.equal(m.get(bad).weakness,'errors');
  assert.ok(m.get(old).due&&m.get(old).recall<.5);
  assert.equal(m.get(old).weakness,'forgetting','sabe el tema pero se le está olvidando');
  assert.ok(m.get(old).dueAt<NOW);
});
test('fluidez: se compara contra TU propio tiempo normal',()=>{
  const [a,b]=ids,events=[...many(a,Array(12).fill(true),{ms:3000}),...many(b,Array(6).fill(true),{ms:12000})];
  const m=M.lessonModels(events,course.id,{now:NOW});
  assert.ok(m.get(b).fluency<m.get(a).fluency);
  const few=M.lessonModels(many(a,Array(4).fill(true),{ms:90000}),course.id,{now:NOW});
  assert.equal(few.get(a).fluency,1,'con pocos datos no se juzga la fluidez');
});
test('tendencia a la baja se detecta',()=>{
  const l=ids[0],pat=[1,1,1,1,1,1,0,0,1,0,0,0].map(Boolean);
  const events=pat.map((c,i)=>ev(l,c,{i:i%3,daysAgo:pat.length-i}));
  assert.ok(M.lessonModels(events,course.id,{now:NOW}).get(l).trend<-.3);
});
test('temas: el débil sale, el fuerte no, y con 2 respuestas nadie es «punto débil»',()=>{
  const [good,bad,few]=[ids[0],ids[5],ids[4]],events=[...many(good,Array(8).fill(true)),   // tres temas (nodos) distintos
    ...many(bad,[0,0,1,0,0,1,0,0].map(Boolean)),...many(few,[false,false])];
  const topics=M.buildTopics(course,lessons,events,{now:NOW}),weak=M.weakTopics(topics);
  assert.ok(weak.length>=1&&weak[0].lessonIds.includes(bad));
  assert.ok(!weak.some(t=>t.lessonIds.includes(good)||t.lessonIds.includes(few)));
});
test('filtros de temas conservan los umbrales, el orden y el límite',()=>{
  const topics=[
    {id:'weak-a',priority:.36,evidence:3},
    {id:'due',priority:.35,evidence:3,due:true},
    {id:'not-due',priority:.2,evidence:3,due:false},
    {id:'few',priority:.9,evidence:2}
  ];
  assert.deepEqual(M.weakTopics(topics,1),[topics[0]]);
  assert.deepEqual(M.weakTopics(topics,-1),[]);
  assert.deepEqual(M.dueTopics(topics),[topics[1]]);
});
test('panorama: sin repasar, la retención proyectada a 7 días es menor',()=>{
  const events=many(ids[0],Array(8).fill(true),{daysAgo:3});
  const s=M.summarize(course,lessons,events,{now:NOW});
  assert.ok(s.retainedNow>0&&s.retainedIn7<s.retainedNow);
  assert.equal(M.summarize(course,lessons,[],{now:NOW}).retainedNow,null);
});
test('compositor: tamaño, sin repetidos, intercalado, favorece lo débil y es reproducible',()=>{
  const weakIds=ids.slice(0,2),goodId=ids[2],events=[...weakIds.flatMap(l=>many(l,[0,0,1,0,0,1,0,0].map(Boolean))),...many(goodId,Array(8).fill(true))];
  const seeded=()=>{let s=7;return()=>(s=(s*16807)%2147483647)/2147483647};
  const a=M.composeSession(course,lessons,events,{size:8,now:NOW,rand:seeded()}),b=M.composeSession(course,lessons,events,{size:8,now:NOW,rand:seeded()});
  assert.equal(a.length,8);assert.deepEqual(a.map(x=>x._exerciseId),b.map(x=>x._exerciseId));
  assert.equal(new Set(a.map(x=>x._exerciseId)).size,a.length);
  const fromWeak=a.filter(x=>weakIds.includes(x._lessonId)).length;assert.ok(fromWeak>=4,'al menos la mitad sale de los temas débiles ('+fromWeak+')');
  assert.deepEqual(M.composeSession(course,lessons,[],{size:8,now:NOW}),[]);
  assert.ok(a.every(x=>x._lessonId&&Number.isInteger(x._exerciseIndex)&&x._exerciseId&&!('_risk' in x)));
});
test('arrange: nunca dos de la misma lección seguidas si hay alternativa',()=>{
  const mk=(l,r,i)=>({_lessonId:l,_risk:r,_exerciseId:l+i,q:i});
  const out=M.arrange([mk('a',.9,1),mk('a',.8,2),mk('a',.7,3),mk('b',.6,4),mk('b',.5,5),mk('c',.2,6)]);
  assert.equal(out[0]._lessonId,'c','calentamiento: el más fácil primero');
  for(let i=1;i<out.length-1;i++)assert.notEqual(out[i]._lessonId,out[i-1]._lessonId);
});

// ───────────── teoría ─────────────
test('teoría: una pregunta con explicación se vuelve tarjeta, sin opciones en el frente',()=>{
  const c=T.toCard({t:'mc',q:'¿Cuánto es 2+2?',o:['3','4'],a:1,why:'Suma.'});
  assert.deepEqual(c,{front:'¿Cuánto es 2+2?',answer:'4',why:'Suma.'});
  assert.equal(T.toCard({t:'mc',q:'x',o:['a'],a:0}),null,'sin explicación no es teoría');
  assert.equal(T.toCard({t:'slide',q:'x',why:'y'}),null);
  assert.equal(T.toCard({t:'type',q:'q',a:['x^2'],why:'w'}).answer,'x^2');
});
test('teoría: intervalos crecen con «Bien», «Otra vez» reaparece en minutos y «Fácil» salta más',()=>{
  let c=T.freshCard();
  c=T.review(c,3,NOW);assert.equal(c.ivl,1);c=T.review(c,3,NOW);assert.equal(c.ivl,3);
  const c3=T.review(c,3,NOW);assert.ok(c3.ivl>=6&&c3.ivl<=9,'tercer repaso ≈ 3×2.3: '+c3.ivl);
  assert.ok(T.review(c,4,NOW).ivl>c3.ivl);assert.ok(T.review(c,2,NOW).ivl<c3.ivl);
  const lapse=T.review(c3,1,NOW);assert.equal(lapse.n,0);assert.equal(lapse.lapses,1);assert.ok(lapse.due-NOW<=15*60000);assert.ok(lapse.ef<c3.ef);
});
test('teoría: la sesión pone primero lo vencido y limita las nuevas',()=>{
  st.pl={};for(const id of ids)st.pl[id]=1;
  const cards={},bank=lessons,list=T.buildTheorySession(course,bank,{size:50,maxNew:3,now:NOW,events:[],completed:st.pl,cards});
  assert.ok(list.length>=1&&list.length<=3,'solo hay tarjetas nuevas: máx. 3 ('+list.length+')');
  const first=list[0];cards[first.id]={...T.freshCard(),n:2,ivl:3,last:NOW-5*DAY,due:NOW-2*DAY};
  const next=T.buildTheorySession(course,bank,{size:5,maxNew:2,now:NOW,events:[],completed:st.pl,cards});
  assert.equal(next[0].id,first.id,'la vencida va primero');
  const c=T.countTheory(course,bank,{now:NOW,events:[],completed:st.pl,cards});assert.equal(c.due,1);assert.ok(c.fresh>=1);
});
test('teoría: calificar guarda el estado en st.theory',()=>{
  st.theory=undefined;const r=T.gradeCard('x:0',3,NOW);
  assert.equal(r.ivl,1);assert.equal(st.theory.cards['x:0'].n,1);
});

// ───────────── entrenador ─────────────
test('entrenador: los hechos que podrían salir del dispositivo no contienen respuestas ni identificadores',async()=>{
  const events=[...many(ids[0],[0,0,1,0,0,1,0,0].map(Boolean))],topics=M.buildTopics(course,lessons,events,{now:NOW}),sum=M.summarize(course,lessons,events,{now:NOW});
  const facts=C.coachFacts(topics,sum,{due:2,fresh:3}),json=JSON.stringify(facts);
  for(const bad of ['exerciseId','sessionId','correct','responseMs','email','lessonId'])assert.ok(!json.includes(bad),bad);
  assert.ok(facts.topics.every(t=>Object.keys(t).every(k=>['topic','strengthPct','firstTryPct','trend','slowerThanUsual','needsReview','issue','answers'].includes(k))));
  assert.match(C.localPlan(facts),/^• Empieza por/);
  assert.match(C.localPlan({topics:[],theoryCardsDue:0,theoryCardsNew:0}),/Completa algunas lecciones/);
  let sent;const ai=await C.coachPlan(facts,{useAi:true,askFn:async m=>{sent=m;return '• Repasa hoy el primer tema y haz tus tarjetas pendientes para fijar lo aprendido.'}});
  assert.equal(ai.source,'ai');assert.ok(sent[1].content===json);
  assert.equal((await C.coachPlan(facts,{useAi:true,askFn:async()=>{throw new Error('x')}})).source,'local');
  assert.equal((await C.coachPlan(facts,{useAi:false,askFn:async()=>{throw new Error('no debe llamarse')}})).source,'local');
});
