// Estado del programa seleccionado y localización de lecciones.
// La definición curricular (programas y módulos reutilizables) vive en curriculum.js.
import {st,save} from '../core/store.js';
import {migrateCourseState} from '../wasm/client-logic.js';
import {courses,programCatalog,upcomingPrograms,curricularModules} from './curriculum.js';
import './advanced-challenges.js';

export {courses,programCatalog,upcomingPrograms,curricularModules};

// Rust normaliza IDs históricos, distribuye score por progreso y valida el curso actual.
const migration=migrateCourseState({
  state:st,
  modules:curricularModules,
  courses:courses.map(({id})=>({id}))
});
Object.assign(st,migration.state);
if(migration.migrated)save();

export let course=courses.find(c=>c.id===st.cr)||courses[0];
export const setCourse=id=>{
  const selected=courses.find(c=>c.id===id);
  if(!selected)return false;
  course=selected;st.cr=selected.id;save();return true;
};

// Si una unidad compartida aparece en varios programas, la lección se atribuye
// al programa que el usuario tiene seleccionado en ese momento.
export const locate=id=>{
  const findIn=c=>{
    for(const u of c.units)for(const n of u.nodes)
      if((n.lessons||[n.lessonId]).includes(id))return{course:c,unit:u,node:n};
    return null;
  };
  return findIn(course)||courses.filter(c=>c.id!==course.id).map(findIn).find(Boolean)||null;
};
export const rnd=i=>{const x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)};
