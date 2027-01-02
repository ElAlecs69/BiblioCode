import {renderXpChart} from '../../wasm/client-logic.js';

// La geometría SVG y el escalado de EXP se calculan en Rust/WASM.
export function lineChart({labels,series,h=250}) {
  return renderXpChart({labels,series,h});
}
