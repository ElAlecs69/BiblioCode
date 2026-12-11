// Clasificación semanal de ejemplo (XP de la semana). Más adelante: viene del backend.
export const rivals=[{n:'Valeria',xp:420},{n:'Camila',xp:380},{n:'Diego',xp:365},{n:'Marcos',xp:300},{n:'Rodrigo',xp:270},{n:'Itzel',xp:240},{n:'Fernanda',xp:210},{n:'Sofía',xp:190},{n:'Emiliano',xp:160},{n:'Luis',xp:140},{n:'Regina',xp:115},{n:'Ana',xp:90},{n:'Santiago',xp:60},{n:'Beto',xp:40}];
export const PROMOTE=5,DEMOTE=3;
// XP de los rivales dentro del ciclo c (f = fracción transcurrida, 0..1): crece con el tiempo y cada ciclo es distinto.
const jit=(c,i)=>{const x=Math.sin((c+1)*12.9898+i*78.233)*43758.5453;return x-Math.floor(x)};
export const rivalsAt=(c,f)=>rivals.map((r,i)=>({id:'r'+i,n:r.n,xp:Math.round(r.xp*(.75+.5*jit(c,i))*Math.min(1,f*1.04))}));
