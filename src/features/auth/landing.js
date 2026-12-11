// Pantalla de bienvenida e ingreso (estructura de es.duolingo.com: barra superior, héroe con la mascota, formulario de ingreso).
import {bullSvg} from '../../ui/mascot.js';
import {config} from '../../config.js';
import {loginWithGoogle,newNonce,authConfig} from './session.js';
import {mountLanguagePicker} from '../../i18n/language-picker.js';
import {preferredLanguage,applyLanguage,hasBuiltinLanguage} from '../../i18n/i18n.js';
const GOOGLE=`<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>`;
const $=(r,s)=>r.querySelector(s);
export function showLanding(){
  const root=document.createElement('div');root.id='auth';document.body.appendChild(root);
  let view=sessionStorage.getItem('bc_auth_view')||'home';sessionStorage.removeItem('bc_auth_view');   // «Crear mi perfil» desde la pantalla de invitado abre el registro
  const fromGuest=sessionStorage.getItem('bc_from_guest')==='1';
  // Un invitado que crea su cuenta no pierde lo avanzado: su progreso (`cq2`) pasa a la cuenta nueva si esta aún no tiene nada.
  // El progreso del invitado (`cq2`) pasa a la cuenta nueva si esta aún no tiene nada; el EXP se importa al servidor una sola vez.
  const adopt=id=>{try{const g=localStorage.getItem('cq2'),k='cq2_'+id;if(fromGuest&&g&&!localStorage.getItem(k))localStorage.setItem(k,g)}catch{}sessionStorage.removeItem('bc_from_guest')};
  const done=me=>{adopt(me.user.id);location.reload()};
  const err=m=>{const e=$(root,'.aerr');if(e){e.textContent=m;e.hidden=false}};
  // El ID de cliente y el nonce de un solo uso los entrega el servidor; el servidor verifica la firma del token de Google.
  const gsi=async()=>{const box=$(root,'#gbtn');if(!box)return;
    let cfg,nonce;
    try{cfg=await authConfig();if(cfg.googleClientId)nonce=await newNonce()}catch{err('No se pudo conectar con el servidor de BiblioCode. Revisa tu conexión.');return}
    if(!cfg.googleClientId){box.innerHTML=`<button type="button" class="aopt" disabled>${GOOGLE}<span>CONTINUAR CON GOOGLE</span></button><p class="alegal">El ingreso con Google aún no está configurado en el servidor (GOOGLE_CLIENT_ID).</p>`;return}
    const init=()=>{try{google.accounts.id.initialize({client_id:cfg.googleClientId,nonce,callback:async r=>{
        try{done(await loginWithGoogle(r.credential))}
        catch(x){err(x.message||'No se pudo iniciar sesión.');gsi()}   // el nonce es de un solo uso: se pide uno nuevo
      }});
      box.innerHTML='';google.accounts.id.renderButton(box,{theme:'outline',size:'large',width:Math.min(375,box.clientWidth||375),text:'continue_with',locale:'es'})}
      catch{err('No se pudo iniciar el ingreso con Google.')}};
    if(window.google?.accounts)return init();
    const sc=document.createElement('script');sc.src='https://accounts.google.com/gsi/client';sc.async=true;sc.onload=init;sc.onerror=()=>err('No se pudo cargar Google. Revisa tu conexión.');document.head.appendChild(sc)};
  const form=reg=>`<div class="aform"><h1>${reg?'Crea tu perfil':'Ingresar'}</h1>
    <p class="mu">Usa tu cuenta de Google: tu progreso, tu liga, tus amigos y tu clan te acompañan en todos tus dispositivos.</p>
    <p class="aerr" role="alert" hidden></p><div id="gbtn" class="gbox"></div>
    <p class="alegal">Al continuar, BiblioCode guarda tu nombre, correo y progreso en su servidor. Puedes borrar tu cuenta cuando quieras desde Preferencias.</p></div>`;
  const paint=()=>{
    root.innerHTML=`<header class="ah">${view==='home'?'<div class="alogo">bibliocode</div>':'<button class="aback" aria-label="Volver">←</button>'}
      <div class="ahr"><div id="landing-language-picker"></div><small id="landing-language-note" class="alang-note">Elige el idioma de la interfaz.</small>${view==='login'?'<button class="aout" data-go="register">REGÍSTRATE</button>':view==='register'?'<button class="aout" data-go="login">INGRESAR</button>':''}</div></header>
      <main class="am">${view==='home'?`<div class="ahero"><div class="ahbull">${bullSvg('talk',300,275)}</div><div class="ahcol"><h1>La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo</h1>
        <button class="big blue" data-go="register">COMIENZA YA</button><button class="aopt" data-go="login">YA TENGO UNA CUENTA</button><button class="alink" data-guest>Probar sin cuenta</button></div></div>`:form(view==='register')}</main>`;
    mountLanguagePicker($(root,'#landing-language-picker'),{value:preferredLanguage(),onChange:item=>{applyLanguage(item.code,{root:document.body,endpoint:config.translation?.baseUrl||'/api/translation',persist:true});const note=$(root,'#landing-language-note');if(note)note.textContent=hasBuiltinLanguage(item.code)?'Se aplicaron traducciones básicas integradas; algunas pantallas pueden conservar el texto original.':'Idioma seleccionado. El contenido se traduce mediante un servicio de traducción en línea cuando admite esta lengua.'}});
    if(view!=='home')gsi();
    applyLanguage(preferredLanguage(),{root:document.body,endpoint:config.translation?.baseUrl||'/api/translation',persist:false});
  };
  root.addEventListener('click',e=>{
    const g=e.target.closest('[data-go]');if(g){view=g.dataset.go;paint();return}
    if(e.target.closest('.aback')){view='home';paint();return}
    if(e.target.closest('[data-guest]')){localStorage.setItem('bc_session',JSON.stringify({id:'guest',name:'Invitado',provider:'guest'}));location.reload();return}
  });
  paint();
}
