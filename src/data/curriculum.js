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

const curricular=composeCurriculum({modules:curricularModules});
export const courses=curricular.courses;
export const upcomingPrograms=curricular.upcomingPrograms;
export const programCatalog=curricular.programCatalog;
