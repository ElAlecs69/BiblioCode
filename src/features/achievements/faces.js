// Caras SVG de dificultad: el diseño y el markup se generan en Rust/WASM.
import {DIFFS} from '../../data/achievements.js';
import {renderDifficultyFace} from '../../wasm/client-logic.js';

let uid=0;
export function face(d,size=48,locked=false) {
  if(!Number.isInteger(d)||d>5)throw new RangeError('Dificultad de logro no válida.');
  const difficulty=DIFFS[d];
  return renderDifficultyFace({
    difficulty,size,locked,
    color:difficulty?.c,
    name:difficulty?.n,
    id:'fc'+(uid++)
  });
}
