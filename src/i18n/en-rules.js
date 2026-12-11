// Reglas para textos en español que el código arma juntando número + sustantivo (p. ej. logros y desafíos).
// Cada regla recibe la cadena ya compuesta («Completa 15 lecciones») y devuelve su equivalente en inglés.
// Se usan en inglés antes de pedirle nada al servidor de traducción.
const NOUN={
  'lección':['lesson','lessons'],'lecciones':['lesson','lessons'],
  'lección sin errores':['flawless lesson','flawless lessons'],'lecciones sin errores':['flawless lesson','flawless lessons'],
  'lección del camino':['path lesson','path lessons'],'lecciones del camino':['path lesson','path lessons'],
  'lección perfecta':['perfect lesson','perfect lessons'],'lecciones perfectas':['perfect lesson','perfect lessons'],
  'práctica':['practice session','practice sessions'],'prácticas':['practice session','practice sessions'],
  'ejercicio':['exercise','exercises'],'ejercicios':['exercise','exercises'],
  'acierto':['correct answer','correct answers'],'aciertos':['correct answer','correct answers'],
  'día':['day','days'],'días':['day','days'],
  'semana':['week','weeks'],'semanas':['week','weeks'],
  'semana distinta':['different week','different weeks'],'semanas distintas':['different week','different weeks'],
  'mes distinto':['different month','different months'],'meses distintos':['different month','different months'],
  'desafío del día':['daily challenge','daily challenges'],'desafíos del día':['daily challenge','daily challenges'],
  'desafío mensual':['monthly challenge','monthly challenges'],'desafíos mensuales':['monthly challenge','monthly challenges'],
  'cofre':['chest','chests'],'cofres':['chest','chests'],
  'vida':['life','lives'],'vidas':['life','lives'],
  'pregunta':['question','questions'],'preguntas':['question','questions'],
  'respuesta':['answer','answers'],'respuestas':['answer','answers'],
  'vez':['time','times'],'veces':['time','times'],
  'minuto':['minute','minutes'],'minutos':['minute','minutes'],
  'hora':['hour','hours'],'horas':['hour','hours'],
  'logro':['achievement','achievements'],'logros':['achievement','achievements']
};
const LEAGUE={Papel:'Paper','Plástico':'Plastic',Madera:'Wood',Cuero:'Leather',Cristal:'Glass',Cobre:'Copper',Bronce:'Bronze',Hierro:'Iron',Plata:'Silver',Oro:'Gold',Diamante:'Diamond',Esmeralda:'Emerald',Maestros:'Masters',Campeones:'Champions',Titanes:'Titans',Leyenda:'Legend',Antimateria:'Antimatter'};
const num=s=>Number(String(s).replace(/[.,\s]/g,''));
const noun=(n,w)=>{const p=NOUN[w];return p?(num(n)===1?p[0]:p[1]):null};
// q = «N sustantivo»
const Q='([\\d.,]+) (.+?)';
const rule=(es,fn)=>({re:new RegExp('^'+es+'$'),fn});
const withQ=(es,en)=>rule(es.replace('{q}',Q),(m)=>{const w=noun(m[1],m[2]);return w?en.replace('{q}',m[1]+' '+w).replace('{n}',m[1]).replace('{noun}',w):''});
const withN=(es,en)=>rule(es.replace('{n}','([\\d.,]+)'),m=>en.replace('{n}',m[1]));

export const RULES=[
  withQ('Completa {q} en menos de 30 segundos','Complete {q} in under 30 seconds'),
  withQ('Completa {q} entre las 4:00 y las 6:59','Complete {q} between 4:00 and 6:59 a.m.'),
  withQ('Completa {q} entre las 23:00 y las 3:59','Complete {q} between 11:00 p.m. and 3:59 a.m.'),
  withQ('Completa {q} en un solo día','Complete {q} in a single day'),
  withQ('Completa los 3 desafíos del día en {q}','Complete all 3 daily challenges on {q}'),
  withQ('Completa {q}','Complete {q}'),
  withQ('Encadena {q} seguidas','Chain {q} in a row'),
  withQ('Encadena {q} a la primera sin fallar','Chain {q} on the first try without a miss'),
  withQ('Responde bien {q}','Answer {q} correctly'),
  withQ('Acierta {q} a la primera en menos de 6 segundos','Get {q} right on the first try in under 6 seconds'),
  withQ('Acierta {q} a la primera','Get {q} right on the first try'),
  withQ('Acierta {q} después de haberlo fallado','Get {q} right after missing it'),
  withQ('Acierta {q} de opción múltiple','Get {q} right in multiple choice'),
  withQ('Acierta {q} con la gráfica interactiva','Get {q} right with the interactive graph'),
  withQ('Alcanza una racha de {q}','Reach a streak of {q}'),
  withQ('Estudia {q} en total','Study for {q} in total'),
  withQ('Estudia {q} de fin de semana','Study on {q} of weekends'),
  withQ('Estudia en {q}','Study in {q}'),
  withQ('Llega al top 5 de la clasificación semanal en {q}','Reach the top 5 of the weekly ranking in {q}'),
  withQ('Llega al top 3 de la clasificación semanal en {q}','Reach the top 3 of the weekly ranking in {q}'),
  withQ('Llega al primer puesto de la clasificación semanal en {q}','Reach first place in the weekly ranking in {q}'),
  withQ('Abre {q} de desafíos','Open {n} challenge {noun}'),
  withQ('Recupera {q} practicando','Recover {q} by practicing'),
  withQ('Hazle {q} al tutor IA','Ask the AI tutor {q}'),
  withQ('Escribe bien {q}','Type {q} correctly'),
  withQ('Ordena bien los pasos {q}','Put the steps in the right order {q}'),
  withQ('Cambia el sonido {q}','Toggle the sound {q}'),
  withQ('Desbloquea {q}','Unlock {q}'),
  withQ('Falla {q}','Miss {q}'),
  rule('Aprende durante ([\\d.,]+) (minutos?|horas?) en total',m=>`Learn for ${m[1]} ${noun(m[1],m[2])} in total`),
  rule('Aprende durante 1 hora en total',()=>'Learn for 1 hour in total'),
  rule('Quédate sin vidas (\\d+) veces',m=>`Run out of lives ${m[1]} times`),
  rule('Asciende a la liga (.+)',m=>LEAGUE[m[1]]?`Promote to the ${LEAGUE[m[1]]} league`:''),
  withN('Obtén {n} EXP en bonos por combo','Earn {n} EXP in combo bonuses'),
  withN('Pregunta {n} veces al tutor IA','Ask the AI tutor {n} times'),
  withN('Encadena {n} aciertos seguidos a la primera','Chain {n} correct answers in a row on the first try'),
  withN('Acierta {n} ejercicios a la primera en menos de 6 s','Get {n} exercises right on the first try in under 6 s'),
  withQ('Acierta {q} con la gráfica','Get {q} right with the graph'),
  withQ('Ordena los pasos bien {q}','Put the steps in the right order {q}'),
  withN('Gana {n} XP en total','Earn {n} XP in total'),
  withN('Gana {n} XP en bonos por combo','Earn {n} XP in combo bonuses'),
  withN('Gana {n} XP en un solo día','Earn {n} XP in a single day'),
  withN('Gana {n} XP en una sola semana','Earn {n} XP in a single week'),
  withN('Gana {n} 💎 en total','Earn {n} 💎 in total'),
  withN('Alcanza {n} XP en total','Reach {n} XP in total'),
  rule('Completa ([\\d.,]+) lecciones: un número (perfecto|de Fibonacci)',m=>`Complete ${m[1]} lessons: a ${m[2]==='perfecto'?'perfect':'Fibonacci'} number`)
];

// Devuelve la traducción de una cadena compuesta, o '' si ninguna regla aplica.
export function ruleTranslate(source){
  for(const {re,fn} of RULES){const m=re.exec(source);if(m){const out=fn(m);if(out)return out}}
  return '';
}
