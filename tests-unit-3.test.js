import test from 'node:test';
import assert from 'node:assert/strict';
import {lessons} from './src/data/exercises.js';
import {courses} from './src/data/curriculum.js';
import './src/data/advanced-challenges.js';
import {BIOMES} from './src/world/biomes.js';
import {THEMES} from './src/game/themes.js';
import {FACTS} from './src/game/facts.js';
import {SIGHTS} from './src/game/sights.js';
import {nodeDesc} from './src/data/nodeInfo.js';
import {skillForExercise} from './src/data/learning-skills.js';
import {types} from './src/features/exercises/types.js';
import {GUIDE} from './src/data/guide.js';
import {EN_CATALOG} from './src/i18n/en-catalog.js';
import {st} from './src/core/store.js';
import {findSecret,secretsFound,SECRET_GEMS} from './src/world/secrets.js';

globalThis.localStorage??={getItem:()=>null,setItem(){},removeItem(){}};
const program=courses.find(c=>c.id==='ingenieria-computacion');
const u3=program.units.filter(u=>u.etapa===1&&u.n===3);
const ids=u3.flatMap(u=>u.nodes.flatMap(n=>n.lessons||[n.lessonId]));
const ctx=()=>new Proxy({},{get:(t,k)=>k in t?t[k]:()=>{},set:(t,k,v)=>(t[k]=v,true)});

test('Unidad 3 = El ingeniero y su entorno socioeconómico: 10 secciones, todas en la Etapa 1',()=>{
  assert.equal(u3.length,10);
  assert.deepEqual(u3.map(u=>u.section),[1,2,3,4,5,6,7,8,9,10]);
  assert.ok(u3.every(u=>u.subjectName==='El ingeniero y su entorno socioeconómico'));
  assert.ok(program.units.filter(u=>u.etapa===1&&u.n<=3).every(u=>u.etapa===1));
  assert.equal(program.stages[0].moduleIds.length,6);
});
test('cada sección tiene mundo propio, jefe, cinemática, descripciones y bancos',()=>{
  assert.equal(new Set(u3.map(u=>u.world)).size,10);
  for(const u of u3){
    assert.ok(BIOMES[u.world]&&THEMES[u.world],u.world);
    for(const s of THEMES[u.world].sights)assert.ok(SIGHTS.includes(s)&&FACTS[s],s);
    assert.ok(u.nodes[0].intro?.lessonId&&u.nodes.at(-1).kind==='boss');
    for(const n of u.nodes){assert.ok(nodeDesc(n).length>30,n.id);for(const l of n.lessons||[n.lessonId])assert.ok(lessons[l].length>=6,l)}
  }
});
test('cada banco tiene un reto de profundidad y uno contraintuitivo, y acepta su respuesta correcta',()=>{
  for(const id of ids){
    const b=lessons[id];
    assert.equal(b.filter(e=>e.challengeKind==='depth').length,1,id);
    assert.equal(b.filter(e=>e.challengeKind==='counterintuitive').length,1,id);
    for(const e of b){
      if(e.t==='mc'){assert.equal(new Set(e.o).size,e.o.length,id);assert.ok(e.a>=0&&types.mc.ok(e,e.a),id)}
      else assert.ok(e.a.length&&e.a.every(a=>types.type.ok(e,a)),id);
      assert.ok(e.why&&e.why.length>5,id);
    }
  }
});
test('los jefes son de respuesta escrita y los retos contraintuitivos del jefe se pueden teclear',()=>{
  for(const id of ids.filter(i=>i.startsWith('boss-')))for(const e of lessons[id]){assert.equal(e.t,'type',id);assert.ok(e.a.every(a=>a.length<=20),id+':'+e.a)}
});
test('cada banco está ligado a una habilidad de la unidad',()=>{for(const id of ids)assert.ok(skillForExercise(id,0).startsWith('soc.'),id)});
test('los biomas de la unidad 3 se dibujan y todo elemento tiene curiosidades',()=>{
  for(const u of u3){
    const b=BIOMES[u.world],g=ctx(),m=[1,1,1];
    for(const l of b.landmarks)b.draw(g,l.kind,40,40,m,1.3);
    for(let r=0;r<1;r+=.05){const k=b.scatter(r);if(k){assert.ok(b.draw&&true);b.draw(g,k,40,40,m,2)}}
    b.fx(g,200,300,3,()=>1);
    assert.ok(b.landmarks.some(l=>l.kind==='egg'),`secreto en ${u.world}`);
    for(const l of b.landmarks){if(l.bld)assert.ok(FACTS[l.fact||l.kind],`${u.world}:${l.kind}`);else assert.ok(l.talk&&l.talk.t.length>=2,`${u.world}:${l.kind}`)}
  }
});
test('las cinemáticas de la unidad 3 pintan todas sus escenas',async()=>{
  globalThis.matchMedia=()=>({matches:true});
  const {societyIntros}=await import('./src/features/intro/society.js');
  assert.deepEqual(Object.keys(societyIntros).sort(),u3.map(u=>u.id).sort());
  for(const [id,d] of Object.entries(societyIntros)){assert.equal(d.scenes.length,3,id);for(const s of d.scenes){const g=ctx();g.L=[];s.paint(g,1.2);assert.ok(s.text.length>80)}}
});

test('cada sección tiene guía con diccionario, datos curiosos y línea del tiempo',()=>{
  for(const u of u3){const g=GUIDE[u.id];assert.ok(g,u.id);assert.ok(g.hero?.name&&g.intro.length>40,u.id);
    assert.ok(g.terms.length>=4&&g.facts.length>=3&&g.time.length>=4,u.id);
    for(const t of g.terms)assert.ok(t.t&&t.d,u.id)}
});
test('la estructura de la unidad (títulos, notas, nodos y cinemáticas) está traducida al inglés',async()=>{
  const {societyIntros}=await import('./src/features/intro/society.js');
  for(const u of u3){for(const k of ['title','note','place','hero'])assert.ok(EN_CATALOG[u[k]],`${u.id}.${k}`);
    assert.ok(EN_CATALOG[u.boss.name]&&EN_CATALOG[u.boss.title],u.id);
    for(const n of u.nodes)assert.ok(EN_CATALOG[n.title],n.id);
    for(const sc of societyIntros[u.id].scenes)assert.ok(EN_CATALOG[sc.title]&&EN_CATALOG[sc.text],u.id)}
});
test('los secretos dan gemas solo la primera vez y cuentan para los logros de exploración',()=>{
  st.eggs={};const g0=st.g,l={kind:'egg',talk:{n:'Secreto de prueba',t:['a','b']}};
  assert.equal(findSecret(l),true);assert.equal(findSecret(l),false);assert.equal(secretsFound(),1);
  assert.ok(st.g-g0>=SECRET_GEMS);assert.ok(st.ach.egg_1);
  assert.equal(findSecret({kind:'tree'}),false);
});
