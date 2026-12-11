import test from 'node:test';
import assert from 'node:assert/strict';
import {lessons} from './src/data/exercises.js';
import {advancedChallengeCoverage} from './src/data/advanced-challenges.js';
import {types} from './src/features/exercises/types.js';
import {translateExerciseContent,PROTECTED_KEYS} from './src/i18n/lesson-content.js';
import {languageLabel,languageRecord} from './src/i18n/language-picker.js';
import {readFile} from 'node:fs/promises';

const allText = async path => readFile(new URL(path, import.meta.url),'utf8');

test('cada banco actual tiene exactamente un reto de profundidad y uno contraintuitivo',()=>{
  assert.equal(advancedChallengeCoverage.banks,Object.keys(lessons).length);
  assert.equal(advancedChallengeCoverage.total,Object.keys(lessons).length*2);
  for(const [id,bank] of Object.entries(lessons)){
    const depth=bank.filter(x=>x.challengeKind==='depth');
    const counter=bank.filter(x=>x.challengeKind==='counterintuitive');
    assert.equal(depth.length,1,`${id}: debe tener un reto de profundidad`);
    assert.equal(counter.length,1,`${id}: debe tener un reto contraintuitivo`);
    for(const exercise of [...depth,...counter]){
      assert.ok(exercise.challengeId);
      assert.ok(exercise.challengeLabel);
      assert.ok(['olympiad','counterintuitive'].includes(exercise.challengeType));
      assert.ok(exercise.difficulty >= 1 && exercise.difficulty <= 5);
      assert.ok(Array.isArray(exercise.prerequisites) && exercise.prerequisites.length);
      assert.ok(exercise.misconceptionTarget);
      assert.ok(exercise.source);
      assert.ok(exercise.why);
      if(exercise.t==='mc'){
        assert.ok(Array.isArray(exercise.o)&&exercise.o.length>=3);
        assert.equal(new Set(exercise.o).size,exercise.o.length,`${id}: las opciones no deben duplicarse`);
        assert.ok(exercise.a>=0&&exercise.a<exercise.o.length);
        assert.equal(types.mc.ok(exercise,exercise.a),true,`${id}: respuesta correcta del reto MC`);
      }else{
        assert.equal(exercise.t,'type');
        assert.ok(Array.isArray(exercise.a)&&exercise.a.length>0);
        for(const answer of exercise.a)assert.equal(types.type.ok(exercise,answer),true,`${id}: respuesta aceptada del reto abierto`);
      }
    }
  }
});

test('las etiquetas visibles de retos se traducen y los metadatos de calificación permanecen protegidos',async()=>{
  assert.ok(PROTECTED_KEYS.has('challengeKind'));
  assert.ok(PROTECTED_KEYS.has('challengeLevel'));
  assert.ok(PROTECTED_KEYS.has('challengeId'));
  assert.ok(PROTECTED_KEYS.has('challengeType'));
  assert.ok(PROTECTED_KEYS.has('prerequisites'));
  assert.ok(PROTECTED_KEYS.has('misconceptionTarget'));
  assert.ok(PROTECTED_KEYS.has('source'));
  const exercise=lessons['derivadas-1'].find(x=>x.challengeKind==='depth');
  const localized=await translateExerciseContent(exercise,async texts=>texts.map(x=>'T:'+x));
  assert.ok(localized.challengeLabel.startsWith('T:'));
  assert.equal(localized.challengeKind,exercise.challengeKind);
  assert.equal(localized.challengeLevel,exercise.challengeLevel);
  assert.equal(localized.challengeId,exercise.challengeId);
  assert.deepEqual(localized.a,exercise.a);
});

test('el catálogo muestra los nombres nativos sin pegar el código al nombre',()=>{
  const chinese=languageRecord('zh');
  assert.ok(chinese);
  const label=languageLabel(chinese);
  assert.ok(!label.endsWith('ZH'));
  assert.ok(!label.includes('ChineseZH'));
});

test('el servidor de BiblioCode atiende healthz, languages y translate de la traducción en línea',async()=>{
  const routes=await allText('./server/src/routes/index.js');
  for(const route of ['healthz','languages','translate'])assert.ok(routes.includes(`/api/translation/${route}`));
});

test('Ajustes comprueba el servicio y distingue error HTTP de idioma no admitido',async()=>{
  const settings=await allText('./src/features/settings/settings.js');
  assert.match(settings,/healthz/);
  assert.match(settings,/Health check HTTP/);
  assert.match(settings,/No admite/);
});


test('los retos se intercalan aleatoriamente sin cambiar el orden de los ejercicios normales',async()=>{
  const {interleaveChallenges}=await import('./src/features/lesson/challenge-order.js');
  const source=[
    {id:'a'},{id:'b'},{id:'c'},{id:'d'},
    {id:'depth',challengeKind:'depth'},{id:'counter',challengeKind:'counterintuitive'}
  ];
  const seen=new Set(),seenKinds=new Set();
  for(let i=0;i<80;i++){
    const result=interleaveChallenges(source);
    assert.deepEqual(result.filter(x=>!x.challengeKind).map(x=>x.id),['a','b','c','d']);
    const selected=result.filter(x=>x.challengeKind);
    assert.ok(selected.length===1||selected.length===2,'cada sesión incluye uno o, ocasionalmente, ambos retos');
    selected.forEach(x=>seenKinds.add(x.challengeKind));
    const positions=result.map((x,index)=>x.challengeKind?index:-1).filter(index=>index>=0);
    assert.ok(positions[0]>0&&positions.at(-1)<result.length-1);
    assert.ok(positions.length<2||positions[1]-positions[0]>1,'dos retos deben quedar separados por una pregunta ordinaria');
    seen.add(positions.join(','));
  }
  assert.deepEqual(seenKinds,new Set(['depth','counterintuitive']));
  assert.ok(seen.size>1,'los retos no deben quedar siempre en el mismo lugar');
});
