// El servicio social conserva las consultas y caché; el panel visual se genera en Rust/WASM.
import {series,periods,loadXp} from '../../services/social.js';
import {renderXpPanel} from '../../wasm/client-logic.js';
import {fmt} from './ui.js';

export const GRANS=[['day','DÍA'],['month','MES'],['year','AÑO']];
export const prefetchXp=(...ids)=>Promise.all(ids.map(loadXp));

export function xpPanel({id,name,gran,vs}) {
  const current=series(id,gran),totals=periods(id);
  const all=[{name,color:'#1cb0f6',vals:current.vals}];
  if(vs)all.push({name:'Tú',color:'var(--tx)',vals:series(vs,gran).vals});
  const data=all.map(item=>({
    ...item,
    formattedTotal:fmt(item.vals.reduce((sum,value)=>sum+value,0))
  }));
  return renderXpPanel({
    gran,
    range:current.range,
    labels:current.labels,
    periods:{
      day:fmt(totals.day),
      month:fmt(totals.month),
      year:fmt(totals.year)
    },
    series:data
  });
}
