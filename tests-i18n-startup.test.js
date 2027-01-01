import test from 'node:test';
import assert from 'node:assert/strict';
import {languageCount,languageRecord,languageLabel} from './src/i18n/language-picker.js';
import {getBuiltinLanguages,splitTranslationText,preserveTranslationWhitespace,TRANSLATION_CHUNK_CHARS} from './src/i18n/i18n.js';
import {renderLanguagePickerShell} from './src/wasm/client-logic.js';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';

const read=path=>readFile(new URL(path,import.meta.url),'utf8');

test('el catálogo incluye los identificadores ISO 639-3 y códigos de uso común',()=>{
  assert.ok(languageCount>=7800);assert.equal(languageRecord('es')?.code3,'spa');assert.equal(languageRecord('en')?.code3,'eng');assert.equal(languageRecord('zh')?.code3,'zho');
  assert.ok(languageRecord('aaa'));assert.match(languageLabel(languageRecord('es')).toLocaleLowerCase(),/español/);
});

test('hay traducciones locales de respaldo para los idiomas principales',()=>{
  const codes=new Set(getBuiltinLanguages());for(const code of ['es','en','pt','fr','de','it','ru','zh','ja','ko','hi','ar','id'])assert.ok(codes.has(code));
});

test('los paquetes locales traducidos a mano cubren las mismas claves que inglés',async()=>{
  const src=await read('./src/i18n/i18n.js'),a=src.indexOf('const BUILTIN={'),b=src.indexOf('\n};',a)+3;
  const BUILTIN=new Function(src.slice(a,b)+'\nreturn BUILTIN;')();
  for(const code of ['zh','fr','pt','hi','de','ru','id']){
    const missing=Object.keys(BUILTIN.en).filter(k=>!BUILTIN[code][k]);
    assert.deepEqual(missing,[],`${code} no traduce: ${missing.join(' | ')}`);
  }
});

test('la lección registra actividad por lessonId, no por microhabilidad',async()=>{
  const lesson=await read('./src/features/lesson/lesson.js');
  assert.match(lesson,/recordAttempt,recordLessonCompleted/);assert.doesNotMatch(lesson,/skillForExercise|skillId/);
  assert.match(lesson,/completedByLesson/);assert.match(lesson,/S\.practice\?\[practiceIds\]/);
});

test('el módulo de lección completa la vinculación ESM sin errores de exportación',()=>{
  const script=`globalThis.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});globalThis.localStorage={getItem(){return null},setItem(){},removeItem(){}};globalThis.sessionStorage={getItem(){return null},setItem(){},removeItem(){}};import('./src/features/lesson/lesson.js').then(m=>{if(!m.openLesson)process.exit(2)}).catch(e=>{console.error(e);process.exit(1)});`;
  const result=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:process.cwd(),encoding:'utf8'});assert.equal(result.status,0,result.stderr);
});

test('el arranque captura errores de módulos y muestra una pantalla de recuperación',async()=>{
  const boot=await read('./src/boot.js');assert.match(boot,/catch\(error\)\{showBootError\(error\)\}/);assert.match(boot,/addEventListener\('unhandledrejection'/);assert.match(boot,/boot-error-detail/);
});

test('el selector ofrece contraste explícito entre texto y lista desplegable',async()=>{
  const css=await read('./src/styles/settings.css');assert.match(css,/\.lp-results[^}]*background:var\(--lp-bg/);assert.match(css,/\.lp-option[^}]*color:var\(--lp-fg/);assert.match(css,/\.lp-search[^}]*-webkit-text-fill-color:var\(--lp-fg/);assert.match(css,/:root\[data-theme=\"light\"\] \.lang-picker\{--lp-bg:#fff;--lp-fg:#202a30/);
});

test('la traducción automática cubre nodos dinámicos, atributos accesibles y placeholders',async()=>{
  const i18n=await read('./src/i18n/i18n.js');
  assert.match(i18n,/MutationObserver/);assert.match(i18n,/attributes:true/);assert.match(i18n,/placeholder.*aria-label.*aria-description/);
  assert.match(i18n,/data-no-translate/);assert.match(i18n,/attribute==='value'/);assert.match(i18n,/i18n:languagechange/);
});


test('cambiar el idioma desde Ajustes guarda la preferencia y dispara applyPrefs con el traductor',async()=>{
  const settings=await read('./src/features/settings/settings.js'),prefs=await read('./src/core/prefs.js');
  assert.match(settings,/setPref\('lang',item\.code\)/);
  assert.match(prefs,/if\(typeof o==='string'&&o==='lang'\)/);
  assert.match(prefs,/save\(\);applyPrefs\(\)/);
  assert.match(prefs,/applyLanguage\(p\.lang[^;]+endpoint:p\.translationUrl\|\|config\.translation/);
});

test('las escenas, el texto del canvas y los diálogos de personajes se traducen como bloques',async()=>{
  const kit=await read('./src/features/intro/kit.js'),intro=await read('./src/features/intro/intro.js'),talk=await read('./src/world/talk.js');
  assert.match(kit,/localizedText\(s\)/);assert.match(intro,/translateTexts\(\[s\.tag,s\.title,s\.text\]\)/);assert.match(intro,/\$\('.ibox'\)\.dataset\.noTranslate='true'/);assert.match(talk,/await translateTexts\(source\)/);assert.doesNotMatch(talk,/translateText\(/);
});

test('el endpoint multilingüe se configura como ruta de servidor y no como API pública directa',async()=>{
  const config=await read('./src/config.js'),prefs=await read('./src/core/prefs.js'),landing=await read('./src/features/auth/landing.js');
  assert.match(config,/baseUrl:'\/api\/translation'/);assert.match(prefs,/config\.translation\?\.baseUrl/);assert.match(landing,/endpoint:config\.translation/);
});

test('la sección Practicar no ofrece diagnósticos ni envío de perfil a IA',async()=>{
  const practice=await read('./src/features/practice/practice.js'),analytics=await read('./src/services/learning-analytics.js'),tutor=await read('./src/features/tutor/tutor.js');assert.match(tutor,/Intl\.DisplayNames/);assert.match(practice,/getCourseSubjectReport/);assert.match(practice,/buildSubjectPracticeSet/);assert.doesNotMatch(practice,/aiLearnerSummary|Analizar con IA|buildAdaptiveSet|skillId/);assert.doesNotMatch(analytics,/skillId|skillForExercise|buildLessonPracticeSet|getLessonSnapshot/);assert.doesNotMatch(tutor,/getLessonSnapshot|analytics|learningProfile|diagn[oó]stic/);
});

test('el buscador de idiomas permite traducir textos auxiliares sin traducir nombres oficiales',async()=>{
  const picker=await read('./src/i18n/language-picker.js'),i18n=await read('./src/i18n/i18n.js');
  const shell=renderLanguagePickerShell({label:'Español',code:'ES',placeholder:'Buscar idioma',id:'languages',count:'7,900'});
  assert.doesNotMatch(picker,/root\.dataset\.noTranslate/);assert.match(picker,/renderLanguagePickerShell/);
  assert.match(shell,/class="lp-count"/);assert.match(shell,/lp-current-label[^>]*data-no-translate/);
  assert.doesNotMatch(i18n,/\.lp-count/);
});

test('la internacionalización incluye texto accesible dentro de SVG y contenido dinámico de ejercicios',async()=>{
  const i18n=await read('./src/i18n/i18n.js'),game=await read('./src/game/ui.js');
  assert.doesNotMatch(i18n,/noscript,svg,canvas/);assert.match(i18n,/MutationObserver/);
  assert.match(game,/translateExerciseContent\(e\)/);assert.match(game,/renderGameQuestionPanel/);
});

test('los párrafos largos de las lecciones se fragmentan sin perder texto y respetan el límite del traductor',()=>{
  const source=('Una explicación matemática extensa conserva todos sus conceptos. '.repeat(70));
  const chunks=splitTranslationText(source,TRANSLATION_CHUNK_CHARS);assert.ok(chunks.length>1);assert.ok(chunks.every(x=>x.length<=TRANSLATION_CHUNK_CHARS));assert.equal(chunks.join(''),source);
  const boundary='a'.repeat(TRANSLATION_CHUNK_CHARS-1)+' '+'b'.repeat(20),edgeChunks=splitTranslationText(boundary,TRANSLATION_CHUNK_CHARS);assert.ok(edgeChunks.every(x=>x.length<=TRANSLATION_CHUNK_CHARS));assert.equal(edgeChunks.join(''),boundary);
});

test('la traducción conserva la indentación y los espacios del DOM sin bloquear el texto traducido',()=>{
  assert.equal(preserveTranslationWhitespace('\n  Hello world  \n','Hola mundo'),'\n  Hola mundo  \n');
  assert.equal(preserveTranslationWhitespace('Hello','Hola'),'Hola');
});
