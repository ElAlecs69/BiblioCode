// Desafíos del día: 3 ranuras (madera → plata → oro). Cada día se eligen 3 distintos, de forma determinista por fecha.
// t:{ranura:meta}; val(st) lee el progreso del día. Los contadores del día viven en st.dc (ver features/progress/track.js).
const pl=(n,a,b)=>n===1?a:b;
export const POOL={
  xp:   {icon:'⚡',text:n=>`Gana ${n} EXP`,                                   val:s=>s.xt,                 t:{0:20,1:40,2:80}},
  time: {icon:'⏱️',text:n=>`Aprende durante ${n} minutos`,                     val:s=>(s.dc.sec||0)/60,     t:{0:3,1:5,2:10}},
  combo:{icon:'🔥',text:n=>`Obtén ${n} EXP en bonos por combo`,                val:s=>s.dc.bonus||0,        t:{1:10,2:15}},
  les:  {icon:'📚',text:n=>`Completa ${n} ${pl(n,'lección','lecciones')}`,     val:s=>s.dc.les||0,          t:{0:1,1:2,2:3}},
  perf: {icon:'🎯',text:n=>`Completa ${n} ${pl(n,'lección sin errores','lecciones sin errores')}`,val:s=>s.dc.perf||0,t:{1:1,2:2}},
  ok:   {icon:'✅',text:n=>`Responde bien ${n} ejercicios`,                    val:s=>s.dc.ok||0,           t:{0:8,1:15,2:25}},
  ft:   {icon:'💡',text:n=>`Acierta ${n} ejercicios a la primera`,             val:s=>s.dc.ft||0,           t:{0:5,1:8,2:12}},
  ai:   {icon:'🤖',text:n=>n===1?'Pregunta algo al tutor IA':`Pregunta ${n} veces al tutor IA`,val:s=>s.dc.ai||0,t:{0:1,1:2,2:3}},
  prac: {icon:'🏋️',text:n=>`Completa ${n} ${pl(n,'práctica','prácticas')}`,    val:s=>s.dc.prac||0,         t:{0:1,1:2}},
  fast: {icon:'🐆',text:n=>`Acierta ${n} ejercicios a la primera en menos de 6 s`,val:s=>s.dc.fast||0,      t:{1:3,2:5}},
  chain:{icon:'⛓️',text:n=>`Encadena ${n} aciertos seguidos a la primera`,     val:s=>s.dc.mxc||0,          t:{1:3,2:5}},
  order:{icon:'🧩',text:n=>`Ordena los pasos bien ${n} ${pl(n,'vez','veces')}`, val:s=>s.dc.t_order||0,      t:{0:1,1:2,2:3}},
  slide:{icon:'📈',text:n=>`Acierta ${n} ${pl(n,'ejercicio','ejercicios')} con la gráfica`,val:s=>s.dc.t_slide||0,t:{0:1,1:2,2:3}},
  typed:{icon:'⌨️',text:n=>`Escribe bien ${n} ${pl(n,'derivada','derivadas')}`,val:s=>s.dc.t_type||0,      t:{0:1,1:2,2:3}}
};
export const CHEST_GEMS=[10,20,40];           // 💎 por cofre (madera, plata, oro)
export const CHEST_NAMES=['de madera','de plata','de oro'];
export const MONTH_GEMS=60;                    // 💎 al completar el desafío mensual
export const MONTHS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
export const MONTH_ART=[ // color de la tarjeta y emblema de la medalla
  ['#2b8be0','❄️'],['#e0457b','💘'],['#34a853','🍀'],['#7a6cf0','🌧️'],['#e0589f','🌸'],['#f0a020','☀️'],
  ['#e5483f','🎆'],['#12a8a0','🌊'],['#2f9e5b','🎺'],['#f07318','🎃'],['#d84fa0','🕯️'],['#c0392b','🎄']];
