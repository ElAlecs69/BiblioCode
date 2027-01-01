// La ejecución de código remoto siempre pasa por el proxy Rust local; HTML se muestra como texto sin scripts.
import {LANGUAGES} from './languages.js';

const URL_RUN='http://127.0.0.1:2001/run';

function nodeProgram(code){
  // Los ejercicios de BiblioCode leen el texto de entrada desde la variable entrada.
  // Piston entrega stdin al proceso Node; el envoltorio mantiene el contrato del editor.
  return "(function (entrada) {\n"+code+"\n})(require('fs').readFileSync(0, 'utf8'));\n";
}

export async function runCode(id,code,stdin=''){
  const language=LANGUAGES[id]?.[1];
  if(!language)return {out:'',err:'Lenguaje no disponible.'};
  if(language==='html'){
    const document=new DOMParser().parseFromString(code,'text/html');
    document.querySelectorAll('script,style').forEach(node=>node.remove());
    return {
      out:document.body.textContent.split('\n').map(value=>value.trim()).filter(Boolean).join('\n'),
      err:''
    };
  }

  const source=language==='node'?nodeProgram(code):code;
  try{
    const response=await fetch(URL_RUN,{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({language,code:source,stdin})
    });
    const result=await response.json();
    return response.ok
      ?result
      :{out:'',err:result.error||'No se pudo ejecutar.'};
  }catch{
    return {out:'',err:'El ejecutor local no responde. Sigue los pasos de runner/README.md.'};
  }
}
