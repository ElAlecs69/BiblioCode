import test from 'node:test';
import assert from 'node:assert/strict';
import {lessons} from './src/data/exercises.js';
import {courses} from './src/data/curriculum.js';
import {BIOMES} from './src/world/biomes.js';
import {THEMES} from './src/game/themes.js';
import {FACTS} from './src/game/facts.js';
import {SIGHTS} from './src/game/sights.js';
import {nodeDesc} from './src/data/nodeInfo.js';
import {skillForExercise} from './src/data/learning-skills.js';
import {types} from './src/features/exercises/types.js';

const program=courses.find(c=>c.id==='ingenieria-computacion');
const ctx=()=>new Proxy({},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>(t[k]=v,true)});

test('Ingeniería en Computación: Unidad 1 = Cálculo (14 secciones) y Unidad 2 = Álgebra Superior (9 secciones)',()=>{
  const u1=program.units.filter(u=>u.etapa===1&&u.n===1),u2=program.units.filter(u=>u.etapa===1&&u.n===2);
  assert.equal(u1.length,14);assert.equal(u2.length,9);
  assert.deepEqual(u2.map(u=>u.section),[1,2,3,4,5,6,7,8,9]);
  assert.ok(u2.every(u=>u.subjectName==='Álgebra Superior'));
});
test('cada nodo tiene id único, banco de ejercicios, descripción y la primera lección lleva cinemática',()=>{
  const ids=new Set();
  for(const u of program.units){
    assert.ok(BIOMES[u.world],`bioma ${u.world}`);assert.ok(THEMES[u.world],`tema ${u.world}`);
    for(const t of THEMES[u.world].sights)assert.ok(SIGHTS.includes(t)&&FACTS[t],`sight ${t}`);
    for(const n of u.nodes){
      assert.ok(!ids.has(n.id),`id repetido ${n.id}`);ids.add(n.id);
      assert.ok(nodeDesc(n).length>20);
      for(const l of n.lessons||[n.lessonId])assert.ok(Array.isArray(lessons[l])&&lessons[l].length>=3,`banco ${l}`);
    }
    assert.ok(u.nodes[0].intro?.lessonId,`cinemática en ${u.id}`);
  }
});
test('los bancos nuevos aceptan su respuesta correcta y no repiten opciones',()=>{
  const ids=program.units.slice(7).concat([]).flatMap(u=>u.nodes.flatMap(n=>n.lessons||[n.lessonId]));
  for(const id of ids)for(const e of lessons[id]){
    if(e.t==='code'){assert.ok(types.code.ok(e,e.expect+'\n'),id);assert.ok(!types.code.ok(e,null),id);assert.ok(e.why.length>5,id);continue}
    if(e.t==='mc'){assert.equal(new Set(e.o).size,e.o.length,id);assert.ok(e.a>=0,id);assert.ok(types.mc.ok(e,e.a))}
    else assert.ok(e.a.every(a=>types.type.ok(e,a)),id);
    assert.ok(e.why&&e.why.length>5,id);
  }
});
test('cada banco nuevo está ligado a una habilidad propia',()=>{
  for(const u of program.units.slice(7))for(const n of u.nodes)for(const l of n.lessons||[n.lessonId])
    assert.ok(!skillForExercise(l,0).startsWith('lesson.'),l);
});
test('los biomas nuevos se dibujan sin errores',()=>{
  for(const w of ['basilea','alejandria','bagdad','gottingen','pascal','instituto']){
    const b=BIOMES[w],g=ctx(),m=[1,1,1];
    for(const l of b.landmarks)b.draw(g,l.kind,40,40,m,1.3);
    for(let r=0;r<1;r+=.05){const k=b.scatter(r);if(k)b.draw(g,k,40,40,m,2)}
    b.fx(g,200,300,3,()=>1);
    for(const l of b.landmarks)if(l.bld)assert.ok(FACTS[l.fact||l.kind]||l.info,`${w}:${l.kind}`);else assert.ok(l.talk,`${w}:${l.kind}`);
  }
});
test('las cinemáticas nuevas pintan todas sus escenas',async()=>{
  globalThis.matchMedia=()=>({matches:true});
  const {extIntros}=await import('./src/features/intro/ext.js');
  assert.equal(Object.keys(extIntros).length,16);
  for(const [id,d] of Object.entries(extIntros)){assert.equal(d.scenes.length,3,id);for(const s of d.scenes){const g=ctx();g.L=[];s.paint(g,1.2);assert.ok(s.text.length>80)}}
});

test('ninguna lección se repite entre nodos del programa',()=>{
  const ids=program.units.flatMap(u=>u.nodes.flatMap(n=>n.lessons||[n.lessonId]).filter(Boolean));
  assert.deepEqual(ids.filter((id,i)=>ids.indexOf(id)!==i),[]);
});
