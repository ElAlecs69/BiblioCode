// Arquitectura curricular: los programas (trayectorias completas) se construyen
// a partir de módulos. Un mismo módulo puede pertenecer a varios programas.
import {countingModule,numberSystemsModule} from './engineering.js';
import {calculusModule} from './calculus.js';
import {algebraModule} from './algebra.js';
import {societyModule} from './society.js';
import {geometryModule} from './geometry.js';
import {physicsModule} from './physics.js';
import {programmingModule} from './programming.js';
import {installGeometryWorlds} from '../world/geometry-world.js';
installGeometryWorlds();
import {linearAlgebraModule,installLinearWorlds} from './algebra-lineal.js';
installLinearWorlds();

export const curricularModules={
  conteo:countingModule,
  'sistemas-numeracion':numberSystemsModule,
  calculo:calculusModule,
  'algebra-superior':algebraModule,
  'ingeniero-sociedad':societyModule,
  'geometria-analitica':geometryModule,
  'fisica':physicsModule,
  'programacion-1':programmingModule,
  'algebra-lineal':linearAlgebraModule
};


import {composeCurriculum} from '../wasm/client-logic.js';

// Programas con contenido jugable actualmente. Los módulos son datos compartidos;
// la numeración de unidades, secciones y etapas se compone en Rust.
const programDefinitions=[
  {
    id:'preescolar',name:'Preescolar',badge:'🧸',level:'Educación inicial',stage:'Escolar',
    statusLabel:'Unidad inicial disponible',moduleIds:['conteo'],
    description:'Conteo, sentido numérico y primeras representaciones de cantidad.'
  },
  {
    id:'ingenieria-computacion',name:'Ingeniería en Computación',badge:'💻',level:'Universidad',
    stage:'Carrera',statusLabel:'Contenido parcial',
    moduleIds:['calculo','algebra-superior','ingeniero-sociedad','geometria-analitica','fisica','programacion-1','algebra-lineal'],
    stages:[
      {n:1,name:'Etapa 1',moduleIds:['calculo','algebra-superior','ingeniero-sociedad','geometria-analitica','fisica','programacion-1']},
      {n:2,name:'Etapa 2',moduleIds:['algebra-lineal'],about:'Resuelve sistemas y razona con vectores, matrices y valores propios'}
    ],
    plannedModules:[
      'probabilidad-estadistica','programacion','estructuras-datos-algoritmos','teoria-computacion',
      'arquitectura-computadoras','sistemas-digitales','sistemas-operativos','redes-computadoras',
      'bases-datos','ingenieria-software','ciberseguridad','inteligencia-artificial',
      'computacion-paralela','interaccion-humano-computadora','proyecto-integrador'
    ],
    description:'Trayectoria universitaria parcial. Etapa 1: Cálculo (Unidad 1), Álgebra Superior (Unidad 2) El ingeniero y su entorno socioeconómico (Unidad 3) y Geometría Analítica (Unidad 4); el resto del plan se desarrollará a partir de programas de referencia como MIT EECS.'
  }
];

// Próximos programas visibles en el selector, aún sin contenido jugable propio.
export const upcomingPrograms=[
  {id:'primaria',name:'Primaria',badge:'✏️',level:'Educación básica',stage:'Escolar',status:'Próximamente',plannedModules:['sistemas-numeracion','aritmetica','geometria','medicion','estadistica-basica']},
  {id:'secundaria',name:'Secundaria',badge:'📘',level:'Educación básica',stage:'Escolar',status:'Próximamente',plannedModules:['aritmetica','algebra','geometria']},
  {id:'preparatoria',name:'Preparatoria',badge:'🎓',level:'Educación media superior',stage:'Escolar',status:'Próximamente',plannedModules:['algebra','geometria-analitica','calculo','probabilidad-estadistica']},
  {id:'derecho',name:'Derecho',badge:'⚖️',level:'Licenciatura',stage:'Carrera',status:'Próximamente',plannedModules:['introduccion-derecho','derecho-constitucional','derecho-civil']},
  {id:'fisica',name:'Física',badge:'🪐',level:'Licenciatura',stage:'Carrera',status:'Próximamente',plannedModules:['calculo','algebra-lineal','mecanica']},
  {id:'economia',name:'Economía',badge:'📈',level:'Licenciatura',stage:'Carrera',status:'Próximamente',plannedModules:['calculo','estadistica','microeconomia','macroeconomia']}
];

const curricular=composeCurriculum({
  modules:curricularModules,
  programs:programDefinitions,
  upcomingPrograms
});
export const courses=curricular.courses;
export const programCatalog=curricular.programCatalog;
