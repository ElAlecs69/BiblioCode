// Ejercicio de código: elegir lenguaje, escribir, ejecutar y comparar la salida.
import {LANGUAGES,normalizeOutput} from '../../services/languages.js';
import {runCode} from '../../services/runner.js';
const store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
const el=(t,text,style)=>{const n=document.createElement(t);if(text!=null)n.textContent=text;if(style)n.style.cssText=style;return n};
export const codeType={
  render(e,box,api){
    const root=el('div',null,'display:flex;flex-direction:column;gap:8px;text-align:left');root.dataset.noTranslate='true';
    const sel=el('select');sel.className='inp';sel.setAttribute('aria-label','Lenguaje que quieres aprender');
    sel.add(new Option('Elige el lenguaje que quieres aprender…',''));
    for(const [id,[name]] of Object.entries(LANGUAGES))sel.add(new Option(name,id));
    const area=el('textarea',null,'font-family:monospace;min-height:220px;tab-size:2;white-space:pre');area.className='inp';area.spellcheck=false;area.setAttribute('aria-label','Editor de código');
    const run=el('button','▶ Ejecutar');run.type='button';run.className='opt';
    const out=el('pre',null,'white-space:pre-wrap;max-height:160px;overflow:auto;margin:0');
    const key=()=>`bc-code:${e.id}:${sel.value}`;
    const load=()=>{const l=LANGUAGES[sel.value];area.disabled=run.disabled=!l;area.value=l?store.get(key())??l[2]:'';out.textContent='';api.set(null,false)};
    sel.onchange=()=>{store.set('bc-code-lang',sel.value);load()};
    area.oninput=()=>{store.set(key(),area.value);api.set(null,false)};
    // Las teclas del editor no deben llegar a los atajos de la lección.
    area.onkeydown=ev=>{ev.stopPropagation();if(ev.key==='Tab'&&!ev.shiftKey){ev.preventDefault();area.setRangeText('  ',area.selectionStart,area.selectionEnd,'end');area.oninput()}};
    run.onclick=async()=>{
      const code=area.value,id=sel.value;run.disabled=true;out.textContent='Ejecutando…';
      let r,good=true,shown='';
      for(const [input,want] of e.cases||[[undefined,e.expect]]){
        r=await runCode(id,code,input);
        good=!r.err&&normalizeOutput(r.out)===want;
        shown=`${input===undefined?'':`Entrada de prueba:\n${input}`}Salida:\n${r.out}${r.err?`\nError:\n${r.err}`:''}${good?'':`\nSe esperaba:\n${want}`}`;
        if(!good)break;
      }
      run.disabled=false;
      if(code!==area.value||id!==sel.value){out.textContent='';return}
      out.textContent=`${shown}\n\n${good?`✅ Correcto${e.cases?` en ${e.cases.length} pruebas`:''}. Pulsa «Comprobar».`:'❌ Revisa la lógica.'}`;
      api.set(good?(e.cases?e.expect:r.out):null,good);
    };
    sel.value=LANGUAGES[store.get('bc-code-lang')]?store.get('bc-code-lang'):'';
    const note=el('small',e.cases?'Lee los datos de la entrada estándar (en JavaScript, del texto «entrada»). Se prueba con varios datos. HTML no puede leer datos.':'');
    root.append(note,sel,area,run,out);box.appendChild(root);load();
  },
  ok:(e,v)=>v!=null&&normalizeOutput(v)===e.expect
};
