// Conserva el orden normal e intercala retos en posiciones variables.
// Cada sesión incluye uno de los dos retos; ocasionalmente muestra ambos.
// Se mantiene separado del motor del juego para poder probarlo sin DOM ni audio.
export function interleaveChallenges(items, random = Math.random) {
  const regular = items.filter(item => !item.challengeKind);
  const special = items.filter(item => item.challengeKind);
  if (!special.length || regular.length < 2) return items;

  // Normalmente se presenta un reto por sesión; en una de cada cinco, aparecen ambos.
  const chosen = special.length > 1 && random() >= 0.8
    ? special
    : [special[Math.floor(random() * special.length)]];
  const gaps = Array.from({ length: regular.length - 1 }, (_, index) => index + 1);
  for (let i = gaps.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [gaps[i], gaps[j]] = [gaps[j], gaps[i]];
  }
  const selected = new Set(gaps.slice(0, Math.min(chosen.length, gaps.length)).sort((a, b) => a - b));
  const result = [];
  let challengeIndex = 0;
  regular.forEach((item, index) => {
    result.push(item);
    if (selected.has(index + 1) && chosen[challengeIndex]) result.push(chosen[challengeIndex++]);
  });
  while (challengeIndex < chosen.length) result.push(chosen[challengeIndex++]);
  return result;
}
