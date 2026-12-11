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

const DAY=86400000,clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
export const MODEL_VERSION='bkt-hl-v1';

// ───────────── parámetros ─────────────
const BKT={prior:.3,learn:.12,slip:.1};
const GUESS={mc:.25,type:.05,order:.1,slide:.2};
const H0=1.5,H_MIN=.3,H_MAX=180,RETAIN_AT=.7;      // vida media inicial (días) · límites · umbral de repaso (retención 70 %)

// ───────────── piezas del modelo (puras) ─────────────
export function bktUpdate(p,correct,guess=.2,{learn,slip}=BKT){
  const post=correct?p*(1-slip)/(p*(1-slip)+(1-p)*guess):p*slip/(p*slip+(1-p)*(1-guess));
  return clamp(post+(1-post)*learn,.01,.99);
}
// Vida media tras una sesión de repaso con `n` primeros intentos y `ok` aciertos; `gapDays` desde la sesión anterior.
export function nextHalfLife(h,{n,ok},gapDays){
  if(n<2)return h;
  const a=ok/n,spacing=clamp(gapDays/h,0,1);
  if(a>=.8)return Math.min(H_MAX,h*(1.4+.8*spacing));
  if(a>=.5)return Math.min(H_MAX,h*1.05);
  return Math.max(H_MIN,h*.5);
}
export const recallAt=(h,days)=>Math.pow(2,-Math.max(0,days)/h);
export const daysUntilRecall=(h,target=RETAIN_AT)=>h*Math.log2(1/target);

const median=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2};

// ───────────── modelo por lección ─────────────
// events: eventos de learning-analytics (answer/hint/lesson_completed) del curso; devuelve Map(lessonId → modelo)
export function lessonModels(events,courseId,{now=Date.now()}={}){
  const by=new Map(),all=[];
  for(const e of events||[]){
    if(e.courseId!==courseId||!e.lessonId)continue;
    const g=by.get(e.lessonId)||{answers:[],hints:0};by.set(e.lessonId,g);
    if(e.kind==='answer')g.answers.push(e);else if(e.kind==='hint')g.hints++;
  }
  for(const g of by.values())for(const a of g.answers)if(a.attemptNo===1&&a.correct&&a.responseMs>300)all.push(a.responseMs);
  const baseline=all.length>=8?median(all):null;        // tu tiempo «normal»; con menos de 8 datos no se juzga la fluidez
  const out=new Map();
  for(const [lessonId,g] of by){
    const answers=g.answers.sort((a,b)=>a.at-b.at),first=answers.filter(a=>a.attemptNo===1);
    if(!first.length)continue;
    // 1) BKT sobre primeros intentos
    let p=BKT.prior;for(const a of first)p=bktUpdate(p,a.correct,GUESS[a.type]??.2);
    // 2) vida media sesión por sesión
    const sessions=new Map();
    for(const a of first){const k=a.sessionId||'s'+Math.floor(a.at/36e5),s=sessions.get(k)||{at:a.at,n:0,ok:0};s.n++;if(a.correct)s.ok++;s.at=Math.max(s.at,a.at);sessions.set(k,s)}
    let h=H0,prevAt=null;
    for(const s of [...sessions.values()].sort((a,b)=>a.at-b.at)){h=nextHalfLife(h,s,prevAt==null?0:(s.at-prevAt)/DAY);prevAt=s.at}
    const lastAt=first[first.length-1].at,ageDays=Math.max(0,(now-lastAt)/DAY),recall=recallAt(h,ageDays);
    const dueAt=lastAt+daysUntilRecall(h)*DAY;
    // 3) fluidez relativa a ti
    const okMs=first.filter(a=>a.correct&&a.responseMs>300).map(a=>a.responseMs),med=median(okMs);
    const ratio=baseline&&med&&okMs.length>=3?med/baseline:null,fluency=ratio==null?1:clamp(1-(ratio-1)/1.5);
    // tendencia: últimos 6 primeros intentos contra los 6 anteriores
    let trend=0;if(first.length>=8){const last=first.slice(-6),prev=first.slice(-12,-6);if(prev.length>=3)trend=clamp(last.filter(a=>a.correct).length/last.length-prev.filter(a=>a.correct).length/prev.length,-1,1)}
    const n=first.length,ok=first.filter(a=>a.correct).length,confidence=n/(n+5),hintRate=clamp(g.hints/Math.max(1,answers.length)*2);
    const strength=p*recall,gap=1-strength,overdue=now>dueAt?clamp((now-dueAt)/(h*DAY)):0;
    const parts={errors:.5*(1-p),forgetting:.5*(1-recall)*p+.08*overdue,slow:.14*(1-fluency),hints:.1*hintRate,declining:.1*Math.max(0,-trend),unsure:.08*(1-confidence)};
    const priority=clamp(.5*gap+.14*(1-fluency)+.1*hintRate+.1*Math.max(0,-trend)+.08*(1-confidence)+.08*overdue);
    const weakness=Object.entries(parts).sort((a,b)=>b[1]-a[1])[0][0];
    out.set(lessonId,{lessonId,know:p,halfLifeDays:h,recall,strength,dueAt,due:now>=dueAt,fluency,trend,confidence,hintRate,evidence:n,
      firstTryRate:ok/n,avgMs:Math.round(median(first.map(a=>a.responseMs))||0),lastAt,priority,weakness});
  }
  return out;
}

// ───────────── temas (nodos del camino) ─────────────
function lessonIndex(course){
  const idx=new Map();
  for(const unit of course?.units||[])for(const node of unit.nodes||[]){
    if(node.kind==='boss'||node.kind==='intro')continue;
    for(const id of node.lessons||[node.lessonId])if(id&&!idx.has(id))idx.set(id,{nodeId:node.id,title:node.title||unit.title,subjectId:unit.subjectId||unit.id,subjectName:unit.subjectName||'',unitTitle:unit.title});
  }
  return idx;
}
export function buildTopics(course,bank,events,{now=Date.now()}={}){
  const models=lessonModels(events,course.id,{now}),idx=lessonIndex(course),groups=new Map();
  for(const [lessonId,m] of models){
    const loc=idx.get(lessonId);if(!loc||!Array.isArray(bank?.[lessonId])||!bank[lessonId].length)continue;
    const g=groups.get(loc.nodeId)||{nodeId:loc.nodeId,title:loc.title,subjectId:loc.subjectId,subjectName:loc.subjectName,lessonIds:[],models:[]};
    g.lessonIds.push(lessonId);g.models.push(m);groups.set(loc.nodeId,g);
  }
  return [...groups.values()].map(g=>{
    const w=g.models.map(m=>m.confidence+.1),sum=w.reduce((a,b)=>a+b,0),avg=k=>g.models.reduce((s,m,i)=>s+m[k]*w[i],0)/sum;
    const worst=g.models.reduce((a,b)=>b.priority>a.priority?b:a);
    return {nodeId:g.nodeId,title:String(g.title).split(' · Lección')[0],subjectId:g.subjectId,subjectName:g.subjectName,lessonIds:g.lessonIds,
      strength:avg('strength'),recall:avg('recall'),know:avg('know'),fluency:avg('fluency'),firstTryRate:avg('firstTryRate'),trend:avg('trend'),confidence:avg('confidence'),
      evidence:g.models.reduce((a,m)=>a+m.evidence,0),avgMs:Math.round(avg('avgMs')),dueAt:Math.min(...g.models.map(m=>m.dueAt)),due:g.models.some(m=>m.due),
      priority:worst.priority,weakness:worst.weakness,lastAt:Math.max(...g.models.map(m=>m.lastAt))};
  }).sort((a,b)=>b.priority-a.priority||a.lastAt-b.lastAt);
}
// Un tema es «punto débil» si su prioridad es alta y hay evidencia suficiente (no se acusa a nadie con 1 respuesta).
export const weakTopics=(topics,limit=5)=>topics.filter(t=>t.priority>=.36&&t.evidence>=3).slice(0,limit);
export const dueTopics=topics=>topics.filter(t=>t.due&&t.priority<.36&&t.evidence>=3);

// Panorama general: retención media hoy y proyectada si no repasas (curva de olvido a 7 días).
export function summarize(course,bank,events,{now=Date.now()}={}){
  const models=[...lessonModels(events,course.id,{now}).values()].filter(m=>m.evidence>=2);
  if(!models.length)return {lessons:0,retainedNow:null,retainedIn7:null,due:0};
  const mean=f=>models.reduce((s,m)=>s+f(m),0)/models.length;
  return {lessons:models.length,retainedNow:mean(m=>m.strength),retainedIn7:mean(m=>m.know*recallAt(m.halfLifeDays,(now-m.lastAt)/DAY+7)),due:models.filter(m=>m.due).length};
}

// ───────────── composición de la sesión ─────────────
function exerciseStats(events,courseId){
  const m=new Map();
  for(const e of events||[]){
    if(e.kind!=='answer'||e.courseId!==courseId||!e.exerciseId)continue;
    const s=m.get(e.exerciseId)||{n:0,firstWrong:0,wrong:0,lastAt:0};
    s.n++;if(!e.correct)s.wrong++;if(e.attemptNo===1&&!e.correct)s.firstWrong++;s.lastAt=Math.max(s.lastAt,e.at||0);m.set(e.exerciseId,s);
  }
  return m;
}
// Riesgo de fallar un ejercicio (0 = lo domina, 1 = lo falla siempre). Sin historial: 0.5 (incertidumbre máxima).
const risk=(s,now,h=7)=>s?clamp((s.firstWrong+.5)/(s.n+1)*.75+clamp((now-s.lastAt)/DAY/Math.max(h,1))*.25):.5;

export function composeSession(course,bank,events,{size=10,now=Date.now(),rand=Math.random,completed={}}={}){
  const models=lessonModels(events,course.id,{now}),stats=exerciseStats(events,course.id),idx=lessonIndex(course);
  const playable=id=>Array.isArray(bank?.[id])&&bank[id].length&&idx.has(id);
  const ranked=[...models.values()].filter(m=>playable(m.lessonId)&&m.evidence>=2).sort((a,b)=>b.priority-a.priority);
  const weak=ranked.filter(m=>m.priority>=.36).slice(0,4),weakIds=new Set(weak.map(m=>m.lessonId));
  const due=ranked.filter(m=>m.due&&!weakIds.has(m.lessonId)).slice(0,3);
  const explore=courseLessonIds(course).filter(id=>playable(id)&&completed[id]&&(models.get(id)?.evidence||0)<5&&!weakIds.has(id)).slice(0,3).map(id=>({lessonId:id}));
  const quota=[['weak',weak,Math.round(size*.6)],['due',due,Math.round(size*.25)],['explore',explore,0]];
  quota[2][2]=Math.max(0,size-quota[0][2]-quota[1][2]);
  // si falta algún grupo, su cupo pasa al primero que tenga lecciones (un solo ciclo, sin perder huecos)
  const have=quota.filter(q=>q[1].length);if(!have.length)return [];
  const spare=quota.filter(q=>!q[1].length).reduce((s,q)=>s+q[2],0);have[0][2]+=spare;
  const chosen=[],used=new Set();
  const items=lessonId=>bank[lessonId].map((ex,i)=>{const id=ex.exerciseId||`${lessonId}:${i}`;return {...ex,_lessonId:lessonId,_exerciseIndex:i,_exerciseId:id,_risk:risk(stats.get(id),now)+rand()*.02}}).filter(x=>x._risk!=null);
  for(const [kind,lessons,n] of have){
    const lists=lessons.map(l=>items(l.lessonId).sort((a,b)=>b._risk-a._risk));
    let taken=0;
    for(let round=0;taken<n&&round<50;round++){
      let progressed=false;
      for(const list of lists){
        if(taken>=n)break;
        const x=list.find(e=>!used.has(e._exerciseId));if(!x)continue;
        used.add(x._exerciseId);chosen.push({...x,_why:kind});taken++;progressed=true;
      }
      if(!progressed)break;
    }
  }
  // relleno: cualquier ejercicio jugable del curso, el de mayor riesgo primero
  if(chosen.length<size){
    const rest=[];for(const id of courseLessonIds(course))if(playable(id)&&(completed[id]||models.has(id)))for(const x of items(id))if(!used.has(x._exerciseId))rest.push({...x,_why:'fill'});
    rest.sort((a,b)=>b._risk-a._risk);for(const x of rest){if(chosen.length>=size)break;chosen.push(x);used.add(x._exerciseId)}
  }
  return arrange(chosen.slice(0,size));
}
// Calentamiento fácil primero y después de más difícil a más fácil, sin dos ejercicios seguidos de la misma lección si se puede evitar.
export function arrange(list){
  if(list.length<3)return list.map(strip);
  const sorted=[...list].sort((a,b)=>a._risk-b._risk),warm=sorted.shift(),rest=sorted.sort((a,b)=>b._risk-a._risk),out=[warm];
  while(rest.length){
    const last=out[out.length-1]._lessonId,k=rest.findIndex(x=>x._lessonId!==last);
    out.push(rest.splice(k<0?0:k,1)[0]);
  }
  return out.map(strip);
}
const strip=({_risk,_why,...x})=>x;
