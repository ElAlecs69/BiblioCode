// Arranque protegido: un error de importación ya no deja la pantalla vacía.
function showBootError(error){
  console.error('[BiblioCode] No se pudo iniciar la aplicación:',error);
  let box=document.getElementById('boot-error');
  if(!box){box=document.createElement('section');box.id='boot-error';box.setAttribute('role','alert');box.innerHTML=`<div class="boot-error-card"><div class="boot-error-icon">⚠️</div><h1>BiblioCode no pudo iniciar</h1><p>Se produjo un error al cargar un módulo. Recarga la página. Si vuelve a ocurrir, comparte el detalle técnico con soporte.</p><details><summary>Detalle técnico</summary><pre id="boot-error-detail"></pre></details><button type="button" id="boot-reload">Recargar BiblioCode</button></div>`;document.body.appendChild(box);box.querySelector('#boot-reload').addEventListener('click',()=>location.reload())}
  box.querySelector('#boot-error-detail').textContent=error?.stack||error?.message||String(error);
}
window.addEventListener('error',event=>{if(event.error)showBootError(event.error)});
window.addEventListener('unhandledrejection',event=>showBootError(event.reason));
async function openMain(){
  const {renderAppShell}=await import('./wasm/client-logic.js');
  const root=document.getElementById('app-root');
  if(!root)throw new Error('No se encontró el contenedor de la aplicación.');
  root.innerHTML=renderAppShell();
  await import('./main.js');
}
async function boot(){
  try{
    const {getSession,isGuest,verifySession}=await import('./features/auth/session.js');
    if(getSession()&&isGuest()){await openMain();return}
    if(getSession()){
      // Cuenta real: el servidor confirma la sesión y entrega perfil, liga y progreso ANTES de abrir la app.
      let me=null;
      try{me=await verifySession()}catch{
        // Sin conexión con el servidor: no se abre una cuenta que no se pudo verificar.
        const box=document.createElement('div');box.id='boot-offline';box.setAttribute('role','alert');
        box.innerHTML='<div class="boot-error-card"><div class="boot-error-icon">📡</div><h1>Sin conexión con BiblioCode</h1><p>No pudimos verificar tu cuenta. Revisa tu conexión e inténtalo de nuevo.</p><button type="button" id="boot-retry">Reintentar</button></div>';
        document.body.appendChild(box);box.querySelector('#boot-retry').onclick=()=>location.reload();return;
      }
      if(me){
        const {prepare}=await import('./services/account.js');
        await prepare(me);
        await openMain();return;
      }
    }
    const {showLanding}=await import('./features/auth/landing.js');showLanding();
  }catch(error){showBootError(error)}
}
boot();
