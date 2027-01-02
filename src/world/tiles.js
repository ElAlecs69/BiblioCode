// Puente con rust/tiles.rs. Si WebAssembly no carga, engine.js sigue dibujando en JavaScript.
let wasm=null;
export const ready=(async()=>{
  try{const bytes=await (await fetch(new URL('./tiles.wasm',import.meta.url))).arrayBuffer();wasm=(await WebAssembly.instantiate(bytes)).instance.exports}catch{}
})();
export const available=()=>!!wasm;
// Registros [d,k,sx,sy,gx,gy], producidos por Rust y usados sin serialización JSON.
export function tileCoordinates(width,d0,d1){
  if(!wasm||d1<d0||width<=0)return null;
  const kmax=(width>>4)+2;
  const capacity=(d1-d0+1)*(2*kmax+1)*6;
  const base=wasm.reserve(capacity*4);
  if(!base)return null;
  const count=wasm.tile_coords(width,d0,d1,base);
  return new Int32Array(wasm.memory.buffer,base,count*6);
}
// list: [x,y,r,g,b,…] con y relativa al borde superior de la franja.
export function paintTiles(g,list,W,top,H){
  const n=list.length/5,bytes=W*H*4,base=wasm.reserve(bytes+list.length*4);
  if(!base)return false;
  new Int32Array(wasm.memory.buffer,base+bytes,list.length).set(list);
  wasm.tiles(base+bytes,n,base,W,H);
  g.putImageData(new ImageData(new Uint8ClampedArray(wasm.memory.buffer,base,bytes),W,H),0,top);
  return true;
}
export const nextLevel=(level,good,first,ms,limit,lives)=>wasm?wasm.next_level(level,+good,+first,ms,limit,lives):level;
// Hoja del cuaderno: los píxeles viven en la memoria de Rust.
export const pad={w:480,h:640,
  clear(){wasm?.pad_clear()},
  line(x0,y0,x1,y1,erase){wasm?.pad_line(x0,y0,x1,y1,+erase)},
  paint(g){if(!wasm)return;const p=wasm.pad_ptr();g.putImageData(new ImageData(new Uint8ClampedArray(wasm.memory.buffer,p,480*640*4),480,640),0,0)}
};
