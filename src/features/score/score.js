// Score y nivel por programa educativo. Cada lección completada suma LESSON_SCORE al programa activo.
// Subir del nivel 1 al 2 cuesta 50; del 2 al 3, 60; del 3 al 4, 70… (+10 por nivel). Cambia las constantes para reajustarlo.
import {st} from '../../core/store.js';
import {courses} from '../../data/course.js';
import {scoreConfig,scoreCost,scoreLevel,updateScore} from '../../wasm/client-logic.js';
const config=scoreConfig();
export const LESSON_SCORE=config.lessonScore,FIRST_LEVEL=config.firstLevel,STEP=config.step;
export const cost=lvl=>scoreCost(lvl);
export const levelOf=score=>scoreLevel(score);
export const scoreOf=id=>st.sc[id]||0;
// Suma score al programa y devuelve {before,after} (niveles) para avisar si subió.
export function addScore(courseId,n=LESSON_SCORE){
  const result=updateScore(scoreOf(courseId),n);st.sc[courseId]=result.score;
  return {before:result.before,after:result.after};
}
// Programas que el jugador está cursando: el actual y los que ya tienen score.
export const myCourses=cur=>courses.filter(c=>c.id===cur||scoreOf(c.id)>0).map(c=>({id:c.id,name:c.name,badge:c.badge,...levelOf(scoreOf(c.id))}));
