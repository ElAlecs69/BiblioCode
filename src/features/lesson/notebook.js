// Cuaderno de cálculos: hoja blanca lateral para dibujar (Rust) y escribir.
import {pad,ready} from '../../world/tiles.js';
export function mountNotebook(root){
  const make=(t,css,text)=>{const n=document.createElement(t);n.style.cssText=css;if(text)n.textContent=text;return n};
  const btnCss='padding:8px 12px;border:2px solid #cfd6dd;border-radius:10px;background:#fff;color:#1b252c;font-weight:800;cursor:pointer';
  const open=make('button','position:fixed;right:12px;bottom:110px;z-index:60;'+btnCss,'📓 Cuaderno');
  const panel=make('aside','position:fixed;right:0;top:0;bottom:0;z-index:61;width:min(360px,92vw);box-sizing:border-box;padding:12px;background:#fff;color:#1b252c;box-shadow:-6px 0 24px #0006;overflow:auto;display:none;flex-direction:column;gap:8px');
  const bar=make('div','display:flex;gap:6px');
  const cv=make('canvas','width:100%;border:2px solid #cfd6dd;border-radius:8px;touch-action:none;cursor:crosshair;background:#fff');cv.width=pad.w;cv.height=pad.h;
  const text=make('textarea','min-height:110px;font:16px monospace;background:#fff;color:#1b252c;border:2px solid #cfd6dd;border-radius:8px;padding:8px');text.placeholder='Escribe tus cálculos…';
  const g=cv.getContext('2d');let erase=false,last=null;
  const button=(label,fn)=>{const b=make('button',btnCss,label);b.type='button';b.onclick=()=>fn(b);bar.appendChild(b)};
  button('✏️ Lápiz',b=>{erase=!erase;b.textContent=erase?'🧽 Borrador':'✏️ Lápiz'});
  button('🗑️ Limpiar',()=>{pad.clear();pad.paint(g);text.value=''});
  button('✕ Cerrar',()=>{panel.style.display='none'});
  const at=ev=>{const r=cv.getBoundingClientRect();return [(ev.clientX-r.left)*pad.w/r.width|0,(ev.clientY-r.top)*pad.h/r.height|0]};
  const stroke=ev=>{const p=at(ev);pad.line(...last,...p,erase);last=p;pad.paint(g)};
  cv.onpointerdown=ev=>{cv.setPointerCapture(ev.pointerId);last=at(ev);stroke(ev)};
  cv.onpointermove=ev=>{if(last)stroke(ev)};
  cv.onpointerup=cv.onpointercancel=()=>{last=null};
  // Lo que se teclea aquí no debe activar los atajos de la lección.
  panel.onkeydown=ev=>ev.stopPropagation();
  open.type='button';open.onclick=()=>{panel.style.display='flex'};
  ready.then(()=>{pad.clear();pad.paint(g)});
  panel.append(bar,cv,text);root.append(open,panel);
  return ()=>{pad.clear();pad.paint(g);text.value='';panel.style.display='none'};
}
