/**
 * Optimal string alignment (restricted Damerau-Levenshtein) distance:
 * insertions, deletions, substitutions, and adjacent transpositions each cost 1.
 */
function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = best;
    }
  }
  return dp[m][n];
}

/**
 * Return the closest candidate within `maxDistance` edits (default 2),
 * breaking ties alphabetically. Returns `undefined` when nothing matches.
 */
export function suggest(input: string, names: readonly string[], maxDistance = 2): string | undefined {
  let bestName: string | undefined;
  let bestDist = maxDistance + 1;

  for (const name of names) {
    const d = editDistance(input, name);
    if (d <= maxDistance && (d < bestDist || (d === bestDist && bestName !== undefined && name < bestName))) {
      bestDist = d;
      bestName = name;
    }
  }
  return bestName;
}
