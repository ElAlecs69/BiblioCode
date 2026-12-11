// Países disponibles para el ranking nacional y el perfil (código ISO 3166-1 alfa-2).
const C=(code,name,g,w)=>({code,name,g,w});
export const COUNTRIES=[
  C('MX','México','es',22),C('US','Estados Unidos','en',8),C('CO','Colombia','es',7),C('AR','Argentina','es',7),C('ES','España','es',7),
  C('CL','Chile','es',4),C('PE','Perú','es',5),C('BR','Brasil','pt',8),C('VE','Venezuela','es',3),C('EC','Ecuador','es',3),
  C('GT','Guatemala','es',2),C('BO','Bolivia','es',2),C('UY','Uruguay','es',1.5),C('DO','Rep. Dominicana','es',2),C('CR','Costa Rica','es',1.5),
  C('PA','Panamá','es',1.5),C('HN','Honduras','es',1.5),C('SV','El Salvador','es',1),C('NI','Nicaragua','es',1),C('PY','Paraguay','es',1),
  C('FR','Francia','fr',3),C('DE','Alemania','de',3),C('IN','India','hi',4),C('JP','Japón','ja',3),C('GB','Reino Unido','en',3),C('CA','Canadá','en',2)
];
// Bandera a partir del código ISO (indicadores regionales Unicode).
export const flag=code=>[...code].map(c=>String.fromCodePoint(127397+c.charCodeAt(0))).join('');
export const countryOf=code=>COUNTRIES.find(c=>c.code===code)||COUNTRIES[0];
