// Instala en Piston la versión más reciente de cada paquete que usa el editor.
const API=process.env.PISTON_URL||'http://127.0.0.1:2000/api/v2';
const want=['python','node','typescript','java','gcc','mono','dotnet','go','rust','kotlin','swift','php','ruby','rscript','nasm','scala','dart','lua','sqlite3','bash','pwsh','julia','elixir','haskell','zig','perl'];
const all=await (await fetch(`${API}/packages`)).json();
const num=v=>v.split(/\D+/).map(Number);
const newer=(a,b)=>{const x=num(a),y=num(b);for(let i=0;i<4;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0};
for(const name of want){
  const p=all.filter(x=>x.language===name).sort((a,b)=>newer(b.language_version,a.language_version))[0];
  if(!p){console.log(`— ${name}: no disponible`);continue}
  if(p.installed){console.log(`✓ ${name}`);continue}
  const r=await fetch(`${API}/packages`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({language:name,version:p.language_version})});
  console.log(`${r.ok?'✓':'✗'} ${name} ${p.language_version}`);
}
