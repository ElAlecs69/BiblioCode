// Estado del programa seleccionado y localización de lecciones.
// La definición curricular (programas y módulos reutilizables) vive en curriculum.js.
import {st,save} from '../core/store.js';
import {courses,programCatalog,upcomingPrograms,curricularModules} from './curriculum.js';
import './advanced-challenges.js';

export {courses,programCatalog,upcomingPrograms,curricularModules};

// Migración de los antiguos cursos por materia a programas educativos.
// Se conserva el score histórico y los identificadores de las lecciones/progreso.
const legacyProgramIds={ing:'preescolar',calc:'ingenieria-computacion'};
let migrated=false,legacyIngMigrated=false;
st.sc ||= {};
const completedModuleScore=moduleId=>{
  const module=curricularModules[moduleId];
  const ids=new Set(module.units.flatMap(u=>u.nodes.flatMap(n=>n.lessons||[n.lessonId])).filter(Boolean));
  return [...ids].filter(id=>st.pl?.[id]).length*10;
};
// El score antiguo de Ingeniería podía mezclar conteo y sistemas de numeración.
// Se distribuye por las lecciones realmente completadas: Conteo -> Preescolar;
// Sistemas de numeración -> Primaria (cuando se habilite); el sobrante queda en Computación.
if(Object.prototype.hasOwnProperty.call(st.sc,'ing')){
  const legacyScore=Math.max(0,Number(st.sc.ing)||0);
  const preScore=completedModuleScore('conteo'),systemsScore=completedModuleScore('sistemas-numeracion');
  const observed=preScore+systemsScore,scale=observed>legacyScore&&observed>0?legacyScore/observed:1;
  const preShare=Math.min(legacyScore,Math.round(preScore*scale/10)*10);
  const systemsShare=Math.min(Math.max(0,legacyScore-preShare),Math.round(systemsScore*scale/10)*10);
  const computingShare=Math.max(0,legacyScore-preShare-systemsShare);
  st.sc.preescolar=(st.sc.preescolar||0)+preShare;
  st.sc.primaria=(st.sc.primaria||0)+systemsShare;
  if(computingShare>0)st.sc['ingenieria-computacion']=(st.sc['ingenieria-computacion']||0)+computingShare;
  delete st.sc.ing;migrated=true;legacyIngMigrated=true;
}
// En la versión previa, sistemas de numeración también sumaba score a Ingeniería.
// Reubicar ese score evita atribuir contenidos escolares a la carrera universitaria.
if(!legacyIngMigrated){
  const computingId='ingenieria-computacion';
  const computingScore=Math.max(0,Number(st.sc[computingId])||0);
  const systemsScore=completedModuleScore('sistemas-numeracion');
  const move=Math.min(computingScore,systemsScore);
  if(move>0){
    st.sc[computingId]=computingScore-move;
    if(!st.sc[computingId])delete st.sc[computingId];
    st.sc.primaria=(st.sc.primaria||0)+move;
    migrated=true;
  }
}
if(Object.prototype.hasOwnProperty.call(st.sc,'calc')){
  st.sc['ingenieria-computacion']=(st.sc['ingenieria-computacion']||0)+(Number(st.sc.calc)||0);
  delete st.sc.calc;migrated=true;
}
if(legacyProgramIds[st.cr]){st.cr=legacyProgramIds[st.cr];migrated=true}
if(!courses.some(c=>c.id===st.cr)){st.cr=courses[0].id;migrated=true}
if(migrated)save();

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
