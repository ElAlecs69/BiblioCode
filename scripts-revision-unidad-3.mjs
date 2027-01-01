// Genera docs/revision-unidad-3.md: todas las preguntas de la Unidad 3 con su respuesta y justificación, para revisión docente.
// Uso: node scripts-revision-unidad-3.mjs
import {writeFileSync} from 'node:fs';
import {lessons} from './src/data/exercises.js';
import {courses} from './src/data/curriculum.js';
import './src/data/advanced-challenges.js';
import {revisionUnit3Report} from './src/wasm/client-logic.js';

const {markdown, questionCount} = revisionUnit3Report({courses, lessons});
writeFileSync('docs/revision-unidad-3.md', markdown);
console.log('preguntas', questionCount);
