import {standing} from '../leagues/standing.js';
import {achievementStats as achievementStatsWasm} from '../../wasm/client-logic.js';

const KEYS=[
  'egg','les','path','prac','perf','sprint','bps','ok','ft','retry','fast','xp','bonus','mxc',
  'bd','bl','bw','bs','days','wkc','mo','lg','top5','top3','top1','dq','dqd','chest','mon',
  'gem','bad','zero','refill','ai','t_mc','t_type','t_order','t_slide','min','dawn','night',
  'wknd','mute','ach'
];

export const statsFor=s=>achievementStatsWasm({state:s,leagueIndex:standing().i});
export const STATS=Object.fromEntries(KEYS.map(key=>[key,s=>statsFor(s)[key]]));
