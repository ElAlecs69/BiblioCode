// Conserva el orden normal e intercala retos en posiciones variables.
// Cada sesión incluye uno de los dos retos; ocasionalmente muestra ambos.
// Se mantiene separado del motor del juego para poder probarlo sin DOM ni audio.
import {interleaveChallenges as interleaveChallengesWasm} from '../../wasm/client-logic.js';

export function interleaveChallenges(items, random = Math.random) {
  const regular = items.filter(item => !item.challengeKind);
  const special = items.filter(item => item.challengeKind);
  if (!special.length || regular.length < 2) return items;
  return interleaveChallengesWasm(items, random());
}
