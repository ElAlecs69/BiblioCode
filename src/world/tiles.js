// Puente con rust/tiles.rs. Si WebAssembly no carga, engine.js sigue dibujando en JavaScript.
let wasm=null;
export const ready=(async()=>{
  try{const bytes=await (await fetch(new URL('./tiles.wasm',import.meta.url))).arrayBuffer();wasm=(await WebAssembly.instantiate(bytes)).instance.exports}catch{}
})();
export const available=()=>!!wasm;
// list: [x,y,r,g,b,…] con y relativa al borde superior de la franja.
export function paintTiles(g,list,W,top,H){
  const n=list.length/5,bytes=W*H*4,base=wasm.reserve(bytes+list.length*4);
  if(!base)return false;
  new Int32Array(wasm.memory.buffer,base+bytes,list.length).set(list);
  wasm.tiles(base+bytes,n,base,W,H);
  g.putImageData(new ImageData(new Uint8ClampedArray(wasm.memory.buffer,base,bytes),W,H),0,top);
  return true;
}
