// Cliente del servicio Rust (ai-rs). Si no está encendido, devuelve null.
export const ai=async(task,data)=>{
  try{const r=await fetch(`http://127.0.0.1:8788/api/ai/${task}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return await r.json()}catch{return null}
};
