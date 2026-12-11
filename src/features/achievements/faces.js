// Caras de dificultad (como en Geometry Dash), generadas por código. d: 0..5; -1 = secreto/bloqueado.
import {DIFFS} from '../../data/achievements.js';
let uid=0;
const eyes=(d,c)=>{
  if(d<=1)return `<circle cx="22" cy="28" r="5" fill="#fff"/><circle cx="42" cy="28" r="5" fill="#fff"/><circle cx="23" cy="29" r="2.6" fill="#10222b"/><circle cx="43" cy="29" r="2.6" fill="#10222b"/>`;
  if(d===2)return `<path d="M15 25L29 29M49 25L35 29" stroke="#10222b" stroke-width="3" stroke-linecap="round"/><circle cx="23" cy="32" r="4.4" fill="#fff"/><circle cx="41" cy="32" r="4.4" fill="#fff"/><circle cx="24" cy="33" r="2.2" fill="#10222b"/><circle cx="40" cy="33" r="2.2" fill="#10222b"/>`;
  if(d===3)return `<path d="M14 22L29 30M50 22L35 30" stroke="#10222b" stroke-width="3.5" stroke-linecap="round"/><circle cx="23" cy="34" r="4.4" fill="#fff"/><circle cx="41" cy="34" r="4.4" fill="#fff"/><circle cx="24" cy="35" r="2.4" fill="#10222b"/><circle cx="40" cy="35" r="2.4" fill="#10222b"/>`;
  if(d===4)return `<path d="M13 21L30 31M51 21L34 31" stroke="#10222b" stroke-width="4" stroke-linecap="round"/><circle cx="23" cy="35" r="4.6" fill="#fff"/><circle cx="41" cy="35" r="4.6" fill="#fff"/><circle cx="23" cy="35.5" r="2" fill="#d4147a"/><circle cx="41" cy="35.5" r="2" fill="#d4147a"/>`;
  return `<path d="M12 20L30 32M52 20L34 32" stroke="#12051f" stroke-width="4.5" stroke-linecap="round"/><path d="M14 36Q23 28 31 36Q23 41 14 36ZM33 36Q41 28 50 36Q41 41 33 36Z" fill="#ffe14d"/><circle cx="23" cy="35.5" r="2.4" fill="#12051f"/><circle cx="41" cy="35.5" r="2.4" fill="#12051f"/>`;
};
const mouth=d=>[
  `<path d="M20 44Q32 56 44 44" fill="none" stroke="#10222b" stroke-width="3.4" stroke-linecap="round"/>`,
  `<path d="M22 46Q32 52 42 46" fill="none" stroke="#10222b" stroke-width="3.4" stroke-linecap="round"/>`,
  `<path d="M23 48H41" stroke="#10222b" stroke-width="3.4" stroke-linecap="round"/>`,
  `<path d="M22 51Q32 43 42 51" fill="none" stroke="#10222b" stroke-width="3.4" stroke-linecap="round"/>`,
  `<path d="M20 52Q32 40 44 52Z" fill="#10222b"/><path d="M25 48L27 52L29 47.5L32 52L35 47.5L37 52L39 48" fill="none" stroke="#fff" stroke-width="1.6"/>`,
  `<path d="M18 50Q32 38 46 50Q32 58 18 50Z" fill="#12051f"/><path d="M23 46L25.5 52L28 46M36 46L38.5 52L41 46" fill="#fff" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>`
][d];
export function face(d,size=48,locked=false){
  const id='fc'+(uid++);
  if(d<0)return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" role="img" aria-label="Logro secreto"><rect x="4" y="6" width="56" height="52" rx="16" fill="#2b3a43" stroke="#3b4d57" stroke-width="3"/><text x="32" y="45" text-anchor="middle" font-size="34" font-weight="900" fill="#6f8794" font-family="Nunito,sans-serif">?</text></svg>`;
  const c=DIFFS[d].c;
  const horns=d===5?`<path d="M12 18L6 2L24 12Z M52 18L58 2L40 12Z" fill="#7a2bd6" stroke="#12051f" stroke-width="2.5" stroke-linejoin="round"/>`:d===4?`<path d="M14 15L10 6L22 12Z M50 15L54 6L42 12Z" fill="${c}" stroke="#10222b" stroke-width="2.5" stroke-linejoin="round"/>`:'';
  const glow=d===5?`<circle cx="32" cy="34" r="31" fill="url(#${id}g)"/>`:'';
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" role="img" aria-label="Dificultad ${DIFFS[d].n}"${locked?' style="filter:grayscale(1) brightness(.62)"':''}>
<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".62"/></linearGradient>${d===5?`<radialGradient id="${id}g"><stop offset=".6" stop-color="${c}" stop-opacity=".55"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`:''}</defs>
${glow}${horns}<rect x="4" y="8" width="56" height="52" rx="17" fill="url(#${id})" stroke="#10222b" stroke-width="3"/><path d="M13 16Q32 8 51 16" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/>
${eyes(d,c)}${mouth(d)}</svg>`;
}
