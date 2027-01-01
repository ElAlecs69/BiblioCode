import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const bytes=await readFile(new URL('./src/world/tiles.wasm',import.meta.url));
const {instance}=await WebAssembly.instantiate(bytes,{});
const wasm=instance.exports;

test('the Rust tiles module exports rendering, adaptive level and notebook functions',()=>{
  for(const name of ['memory','reserve','tiles','next_level','pad_clear','pad_line','pad_ptr']){
    assert.ok(wasm[name],`missing WASM export: ${name}`);
  }
  assert.ok(wasm.memory instanceof WebAssembly.Memory);
});

test('adaptive level decisions execute in the Rust tiles module',()=>{
  assert.equal(wasm.next_level(2,0,0,5000,15000,5),1);
  assert.equal(wasm.next_level(2,1,1,5000,15000,5),3);
  assert.equal(wasm.next_level(3,1,1,20000,15000,5),3);
  assert.equal(wasm.next_level(3,1,1,5000,15000,1),1);
});

test('the isometric rasterizer writes pixels into the exported WASM memory',()=>{
  const width=40,height=30,bufferBytes=width*height*4;
  const records=[12,14,220,160,100];
  const base=wasm.reserve(bufferBytes+records.length*4);
  assert.ok(base>0);
  const listPtr=base+bufferBytes;
  new Int32Array(wasm.memory.buffer,listPtr,records.length).set(records);
  wasm.tiles(listPtr,1,base,width,height);

  const pixels=new Uint32Array(wasm.memory.buffer,base,width*height);
  assert.ok(pixels.some(pixel=>pixel!==0xff1c1610),'expected at least one shaded tile pixel');
});

test('the Rust notebook canvas can be cleared and drawn',()=>{
  const ptr=wasm.pad_clear();
  assert.ok(ptr>0);
  assert.equal(new Uint32Array(wasm.memory.buffer,ptr,1)[0],0xffffffff);
  wasm.pad_line(10,10,20,20,0);
  assert.equal(wasm.pad_ptr(),ptr);
  const pixels=new Uint32Array(wasm.memory.buffer,ptr,480*640);
  assert.ok(pixels.some(pixel=>pixel!==0xffffffff),'expected the pencil stroke to change canvas pixels');
});
