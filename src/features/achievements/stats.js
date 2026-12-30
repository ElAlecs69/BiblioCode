// key -> valor actual (para logros por umbral). Los contadores de por vida están en st.c.
import {standing} from '../leagues/standing.js';
const c=k=>s=>s.c[k]||0;
const weeks=f=>s=>Object.values(s.wr||{}).filter(f).length;
export const STATS={
  egg:s=>Object.keys(s.eggs||{}).length,
  les:c('les'),path:c('path'),prac:c('prac'),perf:c('perf'),sprint:c('sprint'),bps:c('bps'),
  ok:c('ok'),ft:c('ft'),retry:c('retry'),fast:c('fast'),
  xp:s=>s.xp,bonus:c('bonus'),mxc:c('mxc'),bd:c('bd'),bl:c('bl'),bw:c('bw'),
  bs:s=>Math.max(s.bs||0,s.s||0),days:c('days'),wkc:c('wkc'),mo:c('mo'),
  lg:s=>standing().i,top5:weeks(v=>v<5),top3:weeks(v=>v<3),top1:weeks(v=>v<1),
  dq:c('dq'),dqd:c('dqd'),chest:c('chest'),mon:c('mon'),gem:c('gem'),
  bad:c('bad'),zero:c('zero'),refill:c('refill'),ai:c('ai'),
  t_mc:c('t_mc'),t_type:c('t_type'),t_order:c('t_order'),t_slide:c('t_slide'),
  min:s=>Math.floor((s.c.sec||0)/60),dawn:c('dawn'),night:c('night'),wknd:c('wknd'),mute:c('mute'),
  ach:s=>Object.keys(s.ach).length
};
