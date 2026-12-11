// Prueba de nivel: 2 preguntas por unidad, en orden. Se pasa una unidad con 2/2; la prueba termina en la primera unidad fallada.
// Las unidades aprobadas quedan completadas (con su score) y el camino empieza en la primera no aprobada.
import {runQuiz} from '../test/quiz.js';
import {unitQs,pick,ids,markDone} from '../test/skip.js';
export function placement(course,onDone){
  const plan=course.units.map(u=>pick(unitQs(u),2)),total=plan.reduce((a,q)=>a+q.length,0);
  const state=log=>{let k=0;for(let u=0;u<plan.length;u++)for(let j=0;j<plan[u].length;j++){if(k>=log.length)return {u,j};if(!log[k].ok)return {fail:u};k++}return {done:1}};
  runQuiz({title:'Descubre tu nivel',total,next:log=>{const s=state(log);return s.u==null?null:{e:plan[s.u][s.j],tag:s.u}},
    onEnd:(log,finish)=>{
      const s=state(log),n=s.fail!=null?s.fail:course.units.length,units=course.units.slice(0,n),sc=markDone(units.flatMap(u=>u.nodes.flatMap(ids)),course),nx=course.units[n];
      finish({mood:n?'happy':'talk',title:n?(nx?'¡Ya sabes bastante!':'¡Dominas todo el programa!'):'Empezaremos desde el principio',
        text:n?(nx?`Como ya dominas «${units[n-1].title}», deberías empezar por la Unidad ${nx.n}, Sección ${nx.section}: ${nx.title}.`:'Puedes repasar cuando quieras o retar a los jefes.'):'Todavía no hay ninguna unidad aprobada, y está bien: vamos paso a paso.',
        btn:'Continuar',onClose:()=>onDone({passed:n,sc})})}});
}
