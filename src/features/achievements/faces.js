// Caras SVG de dificultad: el diseño y el markup se generan en Rust/WASM.
import {DIFFS} from '../../data/achievements.js';
import {renderDifficultyFace} from '../../wasm/client-logic.js';

let uid=0;
export function face(d,size=48,locked=false) {
  if(!Number.isInteger(d)||d>5)throw new RangeError('Dificultad de logro no válida.');
  const metadata=DIFFS[d];
  return renderDifficultyFace({
    difficulty:d,size,locked,
    color:metadata?.c,
    name:metadata?.n,
    id:'fc'+(uid++)
  });
}
