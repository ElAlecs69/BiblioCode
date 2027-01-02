// Prueba de nivel: 2 preguntas por unidad, en orden. Se pasa una unidad con 2/2; la prueba termina en la primera unidad fallada.
// Las unidades aprobadas quedan completadas (con su score) y el camino empieza en la primera no aprobada.
import {runQuiz} from '../test/quiz.js';
import {unitQs,markDone} from '../test/skip.js';
import {createPlacementPlan,placementProgress,placementSummary} from '../../wasm/client-logic.js';
export function placement(course,onDone){
  const plan=createPlacementPlan(course.units.map(unitQs),2);
  const progress=log=>placementProgress({counts:plan.counts,log});
  const metadata=course.units.map(({title,n,section,nodes})=>({title,n,section,nodes}));
  runQuiz({
    title:'Descubre tu nivel',
    total:plan.total,
    next:log=>{
      const state=progress(log);
      return state.finished?null:{e:plan.plan[state.unit][state.question],tag:state.tag};
    },
    onEnd:(log,finish)=>{
      const state=progress(log);
      const summary=placementSummary({passed:state.passed,units:metadata});
      const sc=markDone(summary.lessonIds,course);
      finish({
        mood:summary.mood,title:summary.title,text:summary.text,
        btn:'Continuar',
        onClose:()=>onDone({passed:summary.passed,sc})
      });
    }
  });
}
