// Insignias SVG generadas por código: escudo + emblema por liga; alas, aura y brillo crecen con el nivel.
let uid=0;
const sword=p=>`<path d="M50 30L56 38V64H44V38Z" fill="${p.a}" stroke="${p.c}" stroke-width="1.5"/><rect x="38" y="64" width="24" height="5" rx="2" fill="${p.e}"/><rect x="47" y="69" width="6" height="12" fill="${p.c}"/>`;
const EM={
  sheet:p=>`<rect x="34" y="36" width="32" height="42" rx="2" fill="${p.a}"/><path d="M56 36h10v10z" fill="${p.c}"/><path d="M40 52h20M40 58h20M40 64h14" stroke="${p.c}" stroke-width="2"/>`,
  brick:p=>`<rect x="32" y="52" width="36" height="24" rx="3" fill="${p.a}"/><rect x="32" y="52" width="36" height="6" rx="3" fill="${p.e}"/><circle cx="41" cy="48" r="4" fill="${p.a}"/><circle cx="59" cy="48" r="4" fill="${p.a}"/><circle cx="41" cy="48" r="2" fill="${p.e}"/><circle cx="59" cy="48" r="2" fill="${p.e}"/>`,
  planks:p=>`<rect x="30" y="40" width="40" height="10" fill="${p.a}"/><rect x="30" y="52" width="40" height="10" fill="${p.b}"/><rect x="30" y="64" width="40" height="10" fill="${p.a}"/><path d="M30 51h40M30 63h40" stroke="${p.c}" stroke-width="2"/><circle cx="35" cy="45" r="1.5" fill="${p.c}"/><circle cx="65" cy="69" r="1.5" fill="${p.c}"/>`,
  stitch:p=>`<rect x="32" y="40" width="36" height="36" rx="8" fill="${p.a}"/><rect x="37" y="45" width="26" height="26" rx="5" fill="none" stroke="${p.e}" stroke-width="2" stroke-dasharray="4 3"/>`,
  gemhex:p=>`<polygon points="50,36 68,46 68,66 50,78 32,66 32,46" fill="${p.a}" stroke="${p.e}" stroke-width="2"/><polygon points="50,36 68,46 50,58 32,46" fill="${p.e}" opacity=".7"/><path d="M50 58V78" stroke="${p.c}" stroke-width="1.5"/>`,
  gemdia:p=>`<polygon points="32,48 40,38 60,38 68,48 50,80" fill="${p.a}" stroke="${p.e}" stroke-width="2"/><path d="M32 48H68M40 38L46 48L50 38L54 48L60 38M46 48L50 80L54 48" stroke="${p.c}" stroke-width="1.5" fill="none"/>`,
  gememe:p=>`<polygon points="40,36 60,36 70,46 70,70 60,80 40,80 30,70 30,46" fill="${p.a}" stroke="${p.e}" stroke-width="2"/><polygon points="42,44 58,44 62,50 62,66 58,72 42,72 38,66 38,50" fill="${p.b}"/>`,
  coin:p=>`<circle cx="50" cy="58" r="20" fill="${p.a}" stroke="${p.c}" stroke-width="3"/><circle cx="50" cy="58" r="13" fill="none" stroke="${p.e}" stroke-width="2"/><path d="M45 58h10M50 53v10" stroke="${p.c}" stroke-width="2.5"/>`,
  sword,
  swords:p=>`<g transform="rotate(-38 50 58)">${sword(p)}</g><g transform="rotate(38 50 58)">${sword(p)}</g>`,
  star:p=>`<polygon points="50,32 57,50 76,50 61,61 67,79 50,68 33,79 39,61 24,50 43,50" fill="${p.a}" stroke="${p.e}" stroke-width="2"/>`,
  helm:p=>`<path d="M30 66C30 46 40 36 50 36S70 46 70 66V74H30Z" fill="${p.a}" stroke="${p.c}" stroke-width="2"/><rect x="36" y="54" width="28" height="6" fill="${p.d}"/><path d="M30 50L22 40M70 50L78 40" stroke="${p.e}" stroke-width="4" stroke-linecap="round"/><path d="M50 36V54" stroke="${p.c}" stroke-width="3"/>`,
  skull:p=>`<path d="M32 58C32 44 40 36 50 36S68 44 68 58C68 64 64 66 64 70V76H36V70C36 66 32 64 32 58Z" fill="${p.a}"/><circle cx="43" cy="56" r="5" fill="${p.d}"/><circle cx="57" cy="56" r="5" fill="${p.d}"/><circle cx="43" cy="56" r="2.5" fill="${p.e}"/><circle cx="57" cy="56" r="2.5" fill="${p.e}"/><path d="M42 70V76M50 70V76M58 70V76" stroke="${p.d}" stroke-width="2"/>`,
  crown:p=>`<path d="M28 74L32 44L43 58L50 38L57 58L68 44L72 74Z" fill="${p.a}" stroke="${p.c}" stroke-width="2" stroke-linejoin="round"/><rect x="28" y="74" width="44" height="7" fill="${p.e}"/><circle cx="50" cy="38" r="3" fill="${p.e}"/>`,
  sun:p=>`<circle cx="50" cy="58" r="12" fill="${p.a}" stroke="${p.e}" stroke-width="2"/><g stroke="${p.e}" stroke-width="3" stroke-linecap="round">${[...Array(8)].map((_,k)=>{const a=k*Math.PI/4;return `<path d="M${50+Math.cos(a)*17|0} ${58+Math.sin(a)*17|0}L${50+Math.cos(a)*27|0} ${58+Math.sin(a)*27|0}"/>`}).join('')}</g>`,
  atom:p=>`<g fill="none" stroke="${p.a}" stroke-width="2.5"><ellipse cx="50" cy="58" rx="24" ry="9"/><ellipse cx="50" cy="58" rx="24" ry="9" transform="rotate(60 50 58)"/><ellipse cx="50" cy="58" rx="24" ry="9" transform="rotate(120 50 58)"/></g><circle cx="50" cy="58" r="6" fill="${p.e}"/>`
};
const wing=(k,p)=>`<path d="M14 24C${4-k*4} ${18-k*4} ${-6-k*4} 32 ${-4-k*3} ${50+k*4}C${-2-k*2} ${64+k*4} 6 74 14 ${76+k*4}Z" fill="${p.b}" stroke="${p.c}" stroke-width="3" stroke-linejoin="round"/>`;
export function badge(L,i,size=100){
  const p=L.pal,id='bd'+(uid++),n=i+1,w=n>=14?3:n>=9?2:n>=5?1:0;
  const wings=w?[...Array(w)].map((_,k)=>wing(w-k,p)).join(''):'';
  return `<svg viewBox="-14 -4 128 118" width="${size}" height="${size*118/128|0}" role="img" aria-label="Liga ${L.name}">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.a}"/><stop offset="1" stop-color="${p.b}"/></linearGradient>${n>=14?`<radialGradient id="${id}g"><stop offset="0" stop-color="${p.e}" stop-opacity=".85"/><stop offset="1" stop-color="${p.e}" stop-opacity="0"/></radialGradient>`:''}</defs>
${n>=14?`<circle cx="50" cy="56" r="62" fill="url(#${id}g)"/>`:''}
${wings?`<g>${wings}</g><g transform="translate(100 0) scale(-1 1)">${wings}</g>`:''}
<path d="M50 6L88 18V56C88 80 70 98 50 106C30 98 12 80 12 56V18Z" fill="url(#${id})" stroke="${p.c}" stroke-width="4" stroke-linejoin="round"/>
<path d="M50 14L80 24V56C80 75 66 90 50 98C34 90 20 75 20 56V24Z" fill="${p.d}"/>
${EM[L.emblem](p)}</svg>`;
}
