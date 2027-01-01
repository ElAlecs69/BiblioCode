import test from 'node:test';
import assert from 'node:assert/strict';
import {runCode} from './src/services/runner.js';
import {LANGUAGES} from './src/services/languages.js';
import {readFile} from 'node:fs/promises';

test('JavaScript exercises are executed by the Rust/Piston runner using Node',async()=>{
  const originalFetch=globalThis.fetch;
  let request=null;
  globalThis.fetch=async(url,options)=>{
    request={url:String(url),options,body:JSON.parse(options.body)};
    return {ok:true,json:async()=>({out:'Hola',err:''})};
  };
  try{
    const result=await runCode('javascript','console.log(entrada.trim())','Hola\\n');
    assert.deepEqual(result,{out:'Hola',err:''});
    assert.equal(LANGUAGES.javascript[1],'node');
    assert.match(request.url,/127\\.0\\.0\\.1:2001\\/run$/);
    assert.equal(request.body.language,'node');
    assert.equal(request.body.stdin,'Hola\\n');
    assert.match(request.body.code,/function \\(entrada\\)/);
    assert.match(request.body.code,/readFileSync\\(0, 'utf8'\\)/);
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test('non-JavaScript languages keep their Piston identifier and source unchanged',async()=>{
  const originalFetch=globalThis.fetch;
  let request=null;
  globalThis.fetch=async(_url,options)=>{
    request=JSON.parse(options.body);
    return {ok:true,json:async()=>({out:'4',err:''})};
  };
  try{
    const result=await runCode('python','print(2 + 2)','');
    assert.deepEqual(result,{out:'4',err:''});
    assert.equal(request.language,'python');
    assert.equal(request.code,'print(2 + 2)');
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test('the browser runner no longer dynamically evaluates user JavaScript',async()=>{
  const source=await readFile(new URL('./src/services/runner.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/new Function|new Worker|eval\\(/);
});
