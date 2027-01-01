// Arranque protegido: un error de importación ya no deja la pantalla vacía.
let bootRendererPromise;
let latestBootDetail='';
function makeBootFallback(kind){
  const card=document.createElement('div');card.className='boot-error-card';
  const icon=document.createElement('div');icon.className='boot-error-icon';icon.textContent=kind==='offline'?'📡':'⚠️';
  const title=document.createElement('h1');title.textContent=kind==='offline'?'Sin conexión con BiblioCode':'BiblioCode no pudo iniciar';
  const description=document.createElement('p');description.textContent=kind==='offline'
    ?'No pudimos verificar tu cuenta. Revisa tu conexión e inténtalo de nuevo.'
    :'Se produjo un error al cargar un módulo. Recarga la página. Si vuelve a ocurrir, comparte el detalle técnico con soporte.';
  card.append(icon,title,description);
  if(kind==='error'){
    const details=document.createElement('details'),summary=document.createElement('summary'),pre=document.createElement('pre');
    summary.textContent='Detalle técnico';pre.id='boot-error-detail';pre.textContent=latestBootDetail;
    details.append(summary,pre);card.append(details);
  }
  const button=document.createElement('button');button.type='button';
  button.id=kind==='offline'?'boot-retry':'boot-reload';button.textContent=kind==='offline'?'Reintentar':'Recargar BiblioCode';
  card.append(button);return card;
}
function renderBootCard(box,kind){
  bootRendererPromise??=import('./wasm/client-logic.js').then(({renderBootError})=>renderBootError).catch(error=>{
    bootRendererPromise=null;throw error;
  });
  bootRendererPromise.then(render=>{
    if(!box.isConnected)return;
    box.innerHTML=render({kind});
    const detail=box.querySelector('#boot-error-detail');if(detail)detail.textContent=latestBootDetail;
  }).catch(error=>{
    console.error('[BiblioCode] No se pudo cargar el renderer Rust de errores; se conserva el mensaje de respaldo.',error);
  });
}
function showBootError(error){
  console.error('[BiblioCode] No se pudo iniciar la aplicación:',error);
  latestBootDetail=error?.stack||error?.message||String(error);
  let box=document.getElementById('boot-error');
  if(!box){box=document.createElement('section');box.id='boot-error';box.setAttribute('role','alert');box.append(makeBootFallback('error'));box.addEventListener('click',e=>{if(e.target.closest('#boot-reload'))location.reload()});document.body.appendChild(box);renderBootCard(box,'error')}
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
        const box=document.createElement('div');box.id='boot-offline';box.setAttribute('role','alert');box.append(makeBootFallback('offline'));
        box.addEventListener('click',e=>{if(e.target.closest('#boot-retry'))location.reload()});document.body.appendChild(box);renderBootCard(box,'offline');return;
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
