// Score y nivel por programa educativo. Cada lección completada suma LESSON_SCORE al programa activo.
// Subir del nivel 1 al 2 cuesta 50; del 2 al 3, 60; del 3 al 4, 70… (+10 por nivel). Cambia las constantes para reajustarlo.
import {st} from '../../core/store.js';
import {courses} from '../../data/course.js';
export const LESSON_SCORE=10,FIRST_LEVEL=50,STEP=10;
export const cost=lvl=>FIRST_LEVEL+STEP*(lvl-1);          // score necesario para pasar de `lvl` a `lvl+1`
export function levelOf(score){
  let lvl=1,rest=Math.max(0,score|0);
  while(rest>=cost(lvl)){rest-=cost(lvl);lvl++}
  return {score:score|0,lvl,into:rest,need:cost(lvl),pct:rest/cost(lvl)*100};
}
export const scoreOf=id=>st.sc[id]||0;
// Suma score al programa y devuelve {before,after} (niveles) para avisar si subió.
export function addScore(courseId,n=LESSON_SCORE){
  const b=levelOf(scoreOf(courseId)).lvl;st.sc[courseId]=scoreOf(courseId)+n;
  return {before:b,after:levelOf(scoreOf(courseId)).lvl};
}
// Programas que el jugador está cursando: el actual y los que ya tienen score.
export const myCourses=cur=>courses.filter(c=>c.id===cur||scoreOf(c.id)>0).map(c=>({id:c.id,name:c.name,badge:c.badge,...levelOf(scoreOf(c.id))}));
