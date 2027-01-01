// Introducción de la primera sesión: Toro (la mascota) hace unas preguntas, ofrece una prueba de nivel y, al terminar,
// muestra la animación de score. Estructura inspirada en la de Duolingo: barra de progreso, globo de diálogo, tarjetas y botón Continuar.
import {st,save} from '../../core/store.js';
import {courses,course,setCourse} from '../../data/course.js';
import {bullSvg} from '../../ui/mascot.js';
import {sfx} from '../../core/audio.js';
import {placement} from './placement.js';
import {showScore} from '../score/anim.js';
import {scoreOf} from '../score/score.js';
import {renderOnboardingStep} from '../../wasm/client-logic.js';
const O=(v,t,i,d)=>({v,t,i,d});
const STEPS=[
  {id:'hi',say:()=>'¡Hola! Yo soy Toro, tu guía en BiblioCode.',big:true},
  {id:'course',say:()=>'¿Qué quieres aprender?',opts:()=>courses.map(c=>O(c.id,c.name,`<span class="crs">${c.badge}</span>`,c.units.length+' unidades')),pick:v=>setCourse(v),grid:true},
  {id:'how',say:()=>'¿Cómo supiste de BiblioCode?',grid:true,opts:()=>[O('tiktok','TikTok','🎵'),O('google','Búsqueda en Google','🔎'),O('tv','TV','📺'),O('news','Noticias, artículos o blog','📰'),O('friends','Amigos o familia','👫'),O('youtube','YouTube','▶️'),O('social','Facebook o Instagram','📘'),O('other','Otra','⋯')]},
  {id:'why',say:()=>`¿Por qué quieres aprender ${course.name.toLowerCase()}?`,grid:true,opts:()=>[O('mind','Ejercitar mi mente','🧠'),O('people','Conectarme con quienes lo disfrutan','🤝'),O('career','Impulsar mi carrera','💼'),O('study','Impulsar mis estudios','📖'),O('exam','Prepararme para un examen','📝'),O('fun','Para divertirme','🎉'),O('other','Otros','⋯')]},
  {id:'know',say:()=>`¿Cuánto sabes de ${course.name.toLowerCase()}?`,opts:()=>['Estoy empezando','Conozco algunas ideas básicas','Puedo resolver problemas simples','Puedo resolver problemas de varios temas','Puedo explicar y resolver casi todo'].map((t,k)=>O(k,t,''))},
  {id:'info',say:()=>'¡Esto es todo lo que puedes lograr!',info:[['🧭','Aprende con historias','Viaja del hueso de Ishango hasta Leibniz'],['🎮','Juega tus lecciones','Esquiva, vence enemigos y jefes respondiendo bien'],['🔥','Crea un hábito','Rachas, ligas, desafíos diarios y clanes']]},
  {id:'goal',say:()=>'¿Cuál es tu meta diaria de aprendizaje?',opts:()=>[[5,'Relajado'],[10,'Normal'],[15,'Serio'],[20,'Intenso']].map(([m,l])=>O(m,m+' min/día','',l)),row:true},
  {id:'notif',say:()=>'Te recordaré practicar hasta que sea un hábito.',notif:true},
  {id:'start',say:()=>'Ahora, veamos el lugar ideal desde donde empezar.',opts:()=>[O('begin','Desde el principio','📕','Completa la lección más fácil del programa'),O('level','Descubrir mi nivel','🧭','Toro te recomendará desde dónde empezar')],rich:true}
];
export function startOnboarding(done){
  const root=document.createElement('div');root.id='onb';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');document.body.appendChild(root);
  const ans={};let i=0;
  const finish=sc=>{st.onb={done:1,at:Date.now(),...ans};save();root.remove();done();if(sc&&sc.to>0)showScore({...sc,from:0,title:'Este es tu score inicial'})};
  const paint=()=>{
    const s=STEPS[i],opts=s.opts?.(),sel=ans[s.id];
    root.innerHTML=renderOnboardingStep({
      index:i,steps:STEPS.length,big:!!s.big,say:s.say(),
      bullHtml:bullSvg('talk',s.big?170:88,s.big?156:80),
      options:opts?.map(o=>({
        v:o.v,text:o.t,iconHtml:o.i||'',iconBars:s.id==='know'?o.v:null,
        description:o.d||'',selected:sel===o.v
      })),
      grid:!!s.grid,row:!!s.row,rich:!!s.rich,
      info:s.info?.map(([icon,title,description])=>({icon,title,description})),
      notification:!!s.notif,notificationState:ans.notif,
      canContinue:!(opts&&sel===undefined)
    });
    const go=root.querySelector('.onbf button');go.focus({preventScroll:true});
    root.querySelector('.back')?.addEventListener('click',()=>{i--;paint()});
    root.querySelectorAll('.onbp').forEach(b=>b.onclick=()=>{const o=opts[+b.dataset.k];ans[s.id]=o.v;s.pick?.(o.v);sfx.tap?.();paint()});
    root.querySelector('[data-notif]')?.addEventListener('click',async e=>{let r='no';try{if('Notification' in window)r=(await Notification.requestPermission())==='granted'?'yes':'no'}catch{}ans.notif=r;st.rem=r==='yes'?1:0;paint()});
    go.onclick=()=>{
      if(i<STEPS.length-1){i++;return paint()}
      if(ans.start==='level'){root.style.display='none';placement(course,r=>{root.style.display='';finish(r.sc)})}
      else finish(null);
    };
  };
  paint();
}
