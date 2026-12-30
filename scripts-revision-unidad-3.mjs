// Genera docs/revision-unidad-3.md: todas las preguntas de la Unidad 3 con su respuesta y justificación, para revisión docente.
// Uso: node scripts-revision-unidad-3.mjs
import {writeFileSync} from 'node:fs';
import {lessons} from './src/data/exercises.js';
import {courses} from './src/data/curriculum.js';
import './src/data/advanced-challenges.js';
const prog=courses.find(c=>c.id==='ingenieria-computacion');
const esc=s=>String(s).replace(/\|/g,'\\|').replace(/\n/g,' ');
let md=`# Revisión docente · Unidad 3: El ingeniero y su entorno socioeconómico\n\nGenerado automáticamente con \`node scripts-revision-unidad-3.mjs\`. Cada fila: pregunta · respuesta correcta · justificación mostrada al estudiante.\nLos retos «profundidad» y «contraintuitivo» se generan con variaciones numéricas; aquí se muestra una instancia. Marca ✔ lo revisado y anota correcciones.\n\n`;
let n=0;
for(const u of prog.units.filter(u=>u.n===3)){
  md+=`## Sección ${u.section} · ${u.title}\n_${u.place}_\n\n`;
  for(const node of u.nodes){
    for(const id of node.lessons||[node.lessonId]){
      md+=`### ${node.title} · banco \`${id}\`\n\n| ✔ | Pregunta | Respuesta | Justificación |\n|---|---|---|---|\n`;
      for(const e of lessons[id]){n++;
        const ans=e.t==='mc'?e.o[e.a]:e.a.join(' / ');
        const tag=e.challengeKind?` _(reto ${e.challengeKind})_`:'';
        md+=`| ☐ | ${esc(e.q)}${tag} | ${esc(ans)} | ${esc(e.why)} |\n`}
      md+='\n'}
  }
}
md+=`\n_Total de preguntas listadas: ${n}._\n`;
writeFileSync('docs/revision-unidad-3.md',md);console.log('preguntas',n);
