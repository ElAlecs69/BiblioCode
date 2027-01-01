import {ai} from '../../services/ai.js';
// Ejercicio de código: elegir lenguaje, escribir, ejecutar y comparar la salida.
import {LANGUAGES,normalizeOutput,matchesOutput} from '../../services/languages.js';
import {runCode} from '../../services/runner.js';
import {renderCodeExercise} from '../../wasm/client-logic.js';
const store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
export const codeType={
  render(e,box,api){
    const root=document.createElement('div');
    root.innerHTML=renderCodeExercise({
      hasCases:!!e.cases,
      languages:Object.entries(LANGUAGES).map(([id,[name]])=>({id,name}))
    });
    root.dataset.noTranslate='true';
    const sel=root.querySelector('select'),area=root.querySelector('textarea'),
      run=root.querySelector('button'),out=root.querySelector('.code-output'),
      term=root.querySelector('.term'),screen=root.querySelector('.term-screen'),
      line=root.querySelector('.term-line');
    let waiting=null;
    if(line)line.onkeydown=ev=>{ev.stopPropagation();if(ev.key==='Enter'&&waiting&&line.value.trim()){ev.preventDefault();const v=line.value.trim();line.value='';line.hidden=true;const f=waiting;waiting=null;f(v)}};
    if(term)term.onclick=()=>line.focus();
    const ask=()=>new Promise(f=>{waiting=f;line.hidden=false;line.focus();term.scrollTop=term.scrollHeight});
    // El ejecutor corre el programa de una vez, así que se repite con los datos ya escritos.
    // Lo que coincide con y sin un dato extra es lo impreso antes de pedirlo.
    let session=0;
    const interact=async(code,id,count)=>{
      const mine=++session,values=[];let printed=0;screen.textContent='';
      for(;;){
        const input=values.map(v=>v+'\n').join(''),done=values.length===count;
        const [r,probe]=await Promise.all([runCode(id,code,input),done?null:runCode(id,code,input+'7\n')]);
        if(mine!==session||!term.isConnected)return false;
        let end=r.out.length;
        if(probe){end=0;while(end<r.out.length&&r.out[end]===probe.out[end])end++}
        screen.textContent+=r.out.slice(printed,end);printed=Math.max(printed,end);
        // Error real (no la falta de datos): también falla al darle un dato más.
        if(done||(r.err&&probe.err&&!r.out&&!probe.out&&/Syntax|error(\[|:)/i.test(r.err)&&!/EOF|NoSuchElement/i.test(r.err))){
          if(r.err)screen.textContent+=`\n${r.err}`;
          return true;
        }
        const v=await ask();if(mine!==session)return false;
        values.push(v);screen.textContent+=v+'\n';
      }
    };
    const load=()=>{session++;waiting=null;if(line)line.hidden=true;if(screen)screen.textContent='';const l=LANGUAGES[sel.value];area.disabled=run.disabled=!l;area.value=l?l[2]:'';out.textContent='';api.set(null,false)};
    sel.onchange=()=>{store.set('bc-code-lang',sel.value);load()};
    area.oninput=()=>{if(waiting){session++;waiting=null;if(line)line.hidden=true;run.disabled=false}api.set(null,false)};
    // Las teclas del editor no deben llegar a los atajos de la lección.
    area.onkeydown=ev=>{ev.stopPropagation();if(ev.key==='Tab'&&!ev.shiftKey){ev.preventDefault();area.setRangeText('  ',area.selectionStart,area.selectionEnd,'end');area.oninput()}};
    const text=r=>`${r.out}${r.err?`\nError:\n${r.err}`:''}`;
    run.onclick=async()=>{
      const code=area.value,id=sel.value;
      run.disabled=true;out.textContent=e.cases?'Responde en la terminal.':'Ejecutando…';
      if(e.cases&&!await interact(code,id,e.cases[0][0].trim().split('\n').length))return;
      let good=true,shown='',result='';
      if(e.cases){
        // La calificación usa los datos del enunciado y otros ocultos.
        for(const [i,[input,want]] of e.cases.entries()){
          const r=await runCode(id,code,input);
          if(!r.err&&matchesOutput(r.out,want))continue;
          good=false;
          shown+=i?'\n\n❌ Funciona con el enunciado, pero falla con otros datos.':`\n\n❌ Con los datos del enunciado se esperaba:\n${want}${r.err?`\nError:\n${r.err}`:''}`;
          break;
        }
        result=e.expect;
        const typed=screen.textContent.split('\n'),wanted=e.cases[0][0].trim().split('\n');
        if(good&&!wanted.every(v=>typed.some(l=>l.endsWith(v)))){good=false;shown='Usa en la terminal los datos del enunciado: '+wanted.join(', ')+'.'}
        if(good){
          out.textContent='La IA está revisando tu código…';
          const review=await ai('review',{question:e.q,language:id,code});
          if(review?.available){good=review.ok===true;shown=`🤖 ${review.comment||''}`}
          else shown='La IA no está disponible; se calificó con las pruebas.';
        }
      }else{
        const r=await runCode(id,code);result=r.out;
        good=!r.err&&normalizeOutput(r.out)===e.expect;
        shown=`Salida:\n${text(r)}${good?'':`\nSe esperaba:\n${e.expect}`}`;
      }
      run.disabled=false;
      if(code!==area.value||id!==sel.value){out.textContent='';return}
      out.textContent=good?`${shown}\n\n✅ Correcto. Pulsa el botón para responder.`:shown;
      api.set(good?result:null,good);
    };
    sel.value=LANGUAGES[store.get('bc-code-lang')]?store.get('bc-code-lang'):'';
    box.appendChild(root);load();
  },
  ok:(e,v)=>v!=null&&normalizeOutput(v)===e.expect
};
