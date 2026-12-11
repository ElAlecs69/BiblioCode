// Mascota de BiblioCode: Toro, un toro de pecho ancho con argolla dorada. Dibujada por código (SVG), sin imágenes.
// mood: 'worried' (diálogo de salir) | 'happy' (fin de lección) | 'talk' (hablando: introducción, avisos). Se reutiliza con bull(mood) dentro de otro <svg>
// o con bullSvg(mood,w,h) como imagen independiente.
const INK='#2b1608',BODY='#a8582b',DARK='#7a3d1d',CREAM='#f4e3c4',HORN='#f6efdc',HORN_D='#cdbf9c',GOLD='#ffc800';
export const bull=(mood='worried')=>{
  const eyes=mood==='happy'
    ?`<path d="M38 52Q46 42 54 52M66 52Q74 42 82 52" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><ellipse cx="36" cy="64" rx="5" ry="3" fill="#ff8a7a" opacity=".7"/><ellipse cx="84" cy="64" rx="5" ry="3" fill="#ff8a7a" opacity=".7"/>`
    :`<circle cx="46" cy="50" r="9" fill="#fff"/><circle cx="74" cy="50" r="9" fill="#fff"/><circle cx="47" cy="53" r="4.6" fill="${INK}"/><circle cx="73" cy="53" r="4.6" fill="${INK}"/><circle cx="48.6" cy="51" r="1.6" fill="#fff"/><circle cx="74.6" cy="51" r="1.6" fill="#fff"/>
${mood==='worried'?`<path d="M37 41L54 35M83 41L66 35" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/><path d="M92 30Q88 38 93 41Q97 36 92 30Z" fill="#1cb0f6"/>`:''}`;
  const mouth=mood==='talk'?`<ellipse cx="60" cy="90" rx="6" ry="3.6" fill="#5a1f12"/>`:mood==='happy'?`<path d="M50 88Q60 96 70 88" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`:`<path d="M52 90Q60 85 68 90" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  return `<ellipse cx="60" cy="104" rx="32" ry="4.5" fill="#37464f"/>
<path d="M30 40C13 38 5 25 8 8C16 19 28 22 44 25Z" fill="${HORN}" stroke="${HORN_D}" stroke-width="2" stroke-linejoin="round"/><path d="M90 40C107 38 115 25 112 8C104 19 92 22 76 25Z" fill="${HORN}" stroke="${HORN_D}" stroke-width="2" stroke-linejoin="round"/>
<rect x="30" y="82" width="60" height="20" rx="10" fill="${DARK}"/><path d="M38 90Q60 98 82 90" fill="none" stroke="${GOLD}" stroke-width="3.5" stroke-linecap="round"/><circle cx="60" cy="97" r="4.2" fill="${GOLD}" stroke="#c69a00" stroke-width="1.4"/>
<ellipse cx="22" cy="48" rx="11" ry="6.5" transform="rotate(-24 22 48)" fill="${DARK}"/><ellipse cx="22" cy="48" rx="6" ry="3.2" transform="rotate(-24 22 48)" fill="#e8a58a"/>
<ellipse cx="98" cy="48" rx="11" ry="6.5" transform="rotate(24 98 48)" fill="${DARK}"/><ellipse cx="98" cy="48" rx="6" ry="3.2" transform="rotate(24 98 48)" fill="#e8a58a"/>
<ellipse cx="60" cy="54" rx="36" ry="32" fill="${BODY}"/><path d="M44 27Q52 15 60 21Q68 15 76 27Q60 23 44 27Z" fill="${DARK}"/>
<path d="M55 26Q60 22 65 26L63.5 50Q60 54 56.5 50Z" fill="${CREAM}" opacity=".9"/>
${eyes}
<ellipse cx="60" cy="74" rx="23" ry="15" fill="${CREAM}"/><ellipse cx="51" cy="72" rx="2.8" ry="3.8" fill="${DARK}"/><ellipse cx="69" cy="72" rx="2.8" ry="3.8" fill="${DARK}"/>
<circle cx="60" cy="80" r="5.4" fill="none" stroke="${GOLD}" stroke-width="2.8"/>${mouth}`;
};
export const bullSvg=(mood='worried',w=120,h=110)=>`<svg viewBox="0 0 120 110" width="${w}" height="${h}" aria-hidden="true">${bull(mood)}</svg>`;
