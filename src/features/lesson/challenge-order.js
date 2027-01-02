// Conserva el orden normal e intercala retos en posiciones variables.
// Cada sesión incluye uno de los dos retos; ocasionalmente muestra ambos.
// Se mantiene separado del motor del juego para poder probarlo sin DOM ni audio.
import {interleaveChallenges as interleaveChallengesWasm} from '../../wasm/client-logic.js';

export function interleaveChallenges(items, random = Math.random) {
  return interleaveChallengesWasm(items, random());
}
