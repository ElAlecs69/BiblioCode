// Cofres y medallas generados por código (SVG), en la línea de las insignias de ligas.
import {MONTH_ART} from '../../data/challenges.js';
let uid=0;
const CH=[{b:'#b8733f',d:'#6e4020',t:'#e8b27a',l:'#ffd23f'},{b:'#aab6c6',d:'#5f6c7c',t:'#e3e9f1',l:'#4cc9f0'},{b:'#ffc800',d:'#b87a00',t:'#fff0a0',l:'#8a4b08'}];
// tier 0..2; state: 'wait' (sin completar), 'ready' (listo para abrir), 'open' (ya abierto)
export function chest(tier,state='wait',size=40){
  const c=CH[tier],open=state==='open';
  const lid=open
    ?`<g transform="rotate(-24 5 13)"><rect x="3" y="4" width="26" height="9" rx="2" fill="${c.b}" stroke="${c.d}" stroke-width="1.5"/><rect x="14" y="4" width="4" height="9" fill="${c.t}"/></g><circle cx="16" cy="12" r="6" fill="${c.l}" opacity=".35"/><path d="M12 14l2-3 2 3-2 3zM18 13l1.6-2.4L21 13l-1.4 2.4z" fill="#fff" opacity=".9"/>`
    :`<rect x="3" y="7" width="26" height="9" rx="2" fill="${c.b}" stroke="${c.d}" stroke-width="1.5"/><rect x="14" y="7" width="4" height="9" fill="${c.t}"/><path d="M5 9h22" stroke="#fff" stroke-opacity=".3" stroke-width="1.5"/>`;
  return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true" ${state==='wait'?'style="filter:saturate(.55) brightness(.9)"':''}>
<rect x="3" y="15" width="26" height="13" rx="2" fill="${open?c.d:c.b}" stroke="${c.d}" stroke-width="1.5"/><rect x="14" y="15" width="4" height="13" fill="${open?c.b:c.t}"/>${lid}
<rect x="13" y="${open?13:14}" width="6" height="6" rx="1.5" fill="${c.l}" stroke="${c.d}" stroke-width="1.2"/></svg>`;
}
// Medalla mensual. m: 0..11. state: 'done' | 'wip' | 'miss' | 'locked'
export function medal(m,state='done',size=56){
  const [col,em]=MONTH_ART[m],id='md'+(uid++),on=state==='done';
  const base=on?col:'#4a5a64',rim=on?'#fff':'#6b7d88';
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" role="img" aria-label="Medalla mensual">
<defs><radialGradient id="${id}" cx=".35" cy=".3"><stop offset="0" stop-color="${on?'#fff':'#8fa1ac'}" stop-opacity=".9"/><stop offset=".45" stop-color="${base}"/><stop offset="1" stop-color="${base}" stop-opacity=".75"/></radialGradient></defs>
<path d="M20 38L12 62L24 56L32 62L36 40Z M44 38L52 62L40 56L32 62L28 40Z" fill="${on?'#2b6fd6':'#3a4952'}"/>
<circle cx="32" cy="27" r="23" fill="url(#${id})" stroke="${rim}" stroke-width="3"/><circle cx="32" cy="27" r="16.5" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="2" stroke-dasharray="3 3"/>
${state==='locked'?`<text x="32" y="36" text-anchor="middle" font-size="26" font-weight="900" fill="#c9d4da" font-family="Nunito,sans-serif">?</text>`
 :`<text x="32" y="35" text-anchor="middle" font-size="22" ${on?'':'style="filter:grayscale(1);opacity:.55"'}>${em}</text>`}</svg>`;
}
