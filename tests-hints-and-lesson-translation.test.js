import test from 'node:test';
import assert from 'node:assert/strict';
import {nonRevealingHint,hintDoesNotExposeExplanation} from './src/features/exercises/hints.js';
import {translateExerciseContent,PROTECTED_KEYS} from './src/i18n/lesson-content.js';
import {tutorPrompt} from './src/wasm/client-logic.js';
import {readFile} from 'node:fs/promises';
const read=path=>readFile(new URL(path,import.meta.url),'utf8');

test('una segunda pista orienta el razonamiento y nunca utiliza la explicación-respuesta',()=>{
  const exercise={t:'mc',q:'¿Cuál es la derivada de x³?',o:['3x²','x²'],a:0,why:'La regla de la potencia da 3x².'};
  const hint=nonRevealingHint(exercise,2);
  assert.ok(hint.length>20);
  assert.equal(hint,nonRevealingHint({...exercise,why:'Una explicación completamente distinta.'},2));
  assert.ok(hintDoesNotExposeExplanation(exercise,hint));
  assert.doesNotMatch(hint,/3x²|x³|derivada de x³/i);
});

test('las pistas específicas usan safeHints y rechazan pistas que revelan la respuesta',()=>{
  const exercise={t:'type',a:['42'],why:'La solución es 42.',safeHintsReviewed:true,safeHints:['Identifica las variables.','Descompón el problema en dos relaciones.']};
  assert.equal(nonRevealingHint(exercise,1),'Identifica las variables.');
  assert.equal(nonRevealingHint(exercise,2),'Descompón el problema en dos relaciones.');
  const unsafe={...exercise,safeHints:['La respuesta es 42.','El resultado correcto es 42.']};
  assert.ok(hintDoesNotExposeExplanation(unsafe,nonRevealingHint(unsafe,2)));
  assert.doesNotMatch(nonRevealingHint(unsafe,2),/42|respuesta es|resultado correcto/i);
  assert.doesNotMatch(nonRevealingHint({...exercise,a:['7'],safeHints:['La solución es 7.','El valor es 7.']},2),/\b7\b/);
  assert.equal(nonRevealingHint({...exercise,safeHintsReviewed:false},2),nonRevealingHint({t:'type'},2),'Las pistas no revisadas no deben mostrarse.');
  assert.doesNotMatch(nonRevealingHint({t:'type',answer:'سبعة',safeHintsReviewed:true,safeHints:['La respuesta es سبعة.']},2),/سبعة/,'La validación de respuestas debe admitir alfabetos no latinos.');
  assert.doesNotMatch(nonRevealingHint({t:'type',correctAnswer:'七',safeHintsReviewed:true,safeHints:['El valor es 七.']},2),/七/,'La validación debe proteger también respuestas en chino.');
});

test('la traducción de una pregunta abarca los campos visibles y conserva la clave de corrección',async()=>{
  const original={t:'mc',q:'Question?',o:['First','Second'],a:1,why:'Explanation.',safeHints:['Hint one','Hint two'],ph:'Type here',s:['Step one','Step two'],target:7,dialog:{narration:'Narrative text',caption:'Caption text'},metadata:{challengeLabel:'Counterintuitive challenge'},formula:'x^2 + 1'};
  const translated=await translateExerciseContent(original,async values=>values.map(value=>'T:'+value));
  assert.equal(translated.q,'T:Question?');
  assert.deepEqual(translated.o,['T:First','T:Second']);
  assert.deepEqual(translated.safeHints,['T:Hint one','T:Hint two']);
  assert.deepEqual(translated.s,['T:Step one','T:Step two']);
  assert.equal(translated.why,'T:Explanation.');
  assert.equal(translated.a,1);
  assert.equal(translated.target,7);
  assert.equal(translated.dialog.narration,'T:Narrative text');
  assert.equal(translated.metadata.challengeLabel,'T:Counterintuitive challenge');
  assert.equal(translated.formula,'x^2 + 1');
  assert.equal(original.dialog.narration,'Narrative text','La traducción no debe mutar el banco original.');
});

test('las pistas de juego no usan la explicación correcta tras el segundo error',async()=>{
  const run=await read('./src/game/run.js'),boss=await read('./src/game/boss.js'),lesson=await read('./src/features/lesson/lesson.js'),tutor=await read('./src/features/tutor/tutor.js');
  assert.match(lesson,/gradeLessonAnswer\(\{/);
  assert.match(lesson,/hint:effect\.hint/);
  assert.doesNotMatch(lesson,/nonRevealingHint/);
  assert.match(run,/text:res\.hp\?\(res\.hint/);
  assert.match(boss,/text:res\.hp\?\(res\.hint/);
  assert.doesNotMatch(run,/res\.tries>1\?'Pista: '\+res\.why/);
  assert.doesNotMatch(boss,/res\.tries>1\?'Pista: '\+res\.why/);
  assert.match(tutor,/tutorPrompt\(\{exercise:ex,tries,language\}\)/);
  const prompt=tutorPrompt({exercise:{q:'¿Cuánto es 2 + 2?',o:['3','4']},tries:2,language:'Español'});
  assert.match(prompt,/nunca reveles la opción correcta/);
  assert.match(prompt,/Intentos fallidos de esta pregunta: 2/);
  assert.doesNotMatch(tutor,/salvo que el estudiante ya haya fallado 2 veces/);
  assert.doesNotMatch(tutor,/Explicación interna.*ex\.why/);
});

test('el panel traduce el ejercicio antes de mostrarlo y localiza la retroalimentación',async()=>{
  const ui=await read('./src/game/ui.js');
  assert.match(ui,/translateExerciseContent\(e\)/);
  assert.match(ui,/translateTexts\(\[name,btn/);
  assert.match(ui,/translateTexts\(\[title,text\|\|''/);
});

test('todos los bancos de lecciones activos traducen recursivamente cada texto visible sin cambiar las respuestas',async()=>{
  const {lessons}=await import('./src/data/exercises.js');
  // Carga los programas reales: Preescolar (Conteo) e Ingeniería en Computación (Cálculo),
  // incluidos sus módulos de ejercicios y bancos de jefes.
  await Promise.all([import('./src/data/engineering.js'),import('./src/data/calculus.js'),import('./src/data/advanced-challenges.js')]);
  let count=0,visibleTextCount=0,lessonCount=0;
  const checkTree=(source,localized,path=[],inheritedProtected=false)=>{
    if(typeof source==='string'){
      const protectedField=inheritedProtected||PROTECTED_KEYS.has(String(path.at(-1)??''));
      if(source.trim()){
        visibleTextCount++;
        assert.equal(localized,protectedField?source:'L:'+source,`Texto visible/protegido: ${path.join('.')}`);
      }
      return;
    }
    if(Array.isArray(source)){source.forEach((value,index)=>checkTree(value,localized?.[index],[...path,index],inheritedProtected));return}
    if(source&&typeof source==='object')for(const [key,value] of Object.entries(source)){
      checkTree(value,localized?.[key],[...path,key],inheritedProtected||PROTECTED_KEYS.has(key));
    }
  };
  for (const bank of Object.values(lessons)) {
    if(bank.length)lessonCount++;
    for (const exercise of bank) {
      const localized=await translateExerciseContent(exercise,async values=>values.map(value=>'L:'+value));
      assert.ok(localized.q?.startsWith('L:'),'El enunciado debe traducirse antes de mostrarse.');
      assert.deepEqual(localized.a,exercise.a,'La clave de corrección debe permanecer idéntica.');
      assert.equal(localized.target,exercise.target,'El objetivo numérico debe permanecer idéntico.');
      checkTree(exercise,localized);
      for (const attempts of [1,2]) {
        const hint=nonRevealingHint(exercise,attempts);
        assert.ok(hintDoesNotExposeExplanation(exercise,hint),`La pista de ${exercise._lessonId||'la lección'} no debe revelar respuesta ni explicación.`);
      }
      count++;
    }
  }
  assert.ok(count>=200,`Se esperaban al menos doscientos ejercicios de los programas activos; se encontraron ${count}.`);
  assert.ok(lessonCount>=60,`Se esperaban al menos sesenta lecciones con bancos; se encontraron ${lessonCount}.`);
  assert.ok(visibleTextCount>=1000,`Se esperaba comprobar al menos mil campos textuales; se encontraron ${visibleTextCount}.`);
});
