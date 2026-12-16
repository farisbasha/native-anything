#!/usr/bin/env node
// Compares a reproduced parity report with the committed one: do the verdicts reproduce?
// Usage: node scripts/compare-reports.mjs <committed.json> <reproduced.json> [--out result.json] [--md summary.md] [--ink-tol 1.0]
// Exit 0 when every screen has the same status in both, 3 when any differs. Ink differences are listed, and flagged above --ink-tol.
import fs from 'node:fs';

const args = process.argv.slice(2);
const flag = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const [a, b] = args.filter((x, i) => !x.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const tol = Number(flag('--ink-tol', '1.0'));
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const committed = read(a);
const repro = read(b);
const byId = (r) => new Map(r.results.map((x) => [x.id, x]));
const ca = byId(committed);
const rb = byId(repro);
const rows = [];
for (const id of new Set([...ca.keys(), ...rb.keys()])) {
  const x = ca.get(id);
  const y = rb.get(id);
  const inkC = x?.metrics?.inkMatch;
  const inkR = y?.metrics?.inkMatch;
  rows.push({
    id,
    committed: x?.status ?? 'missing',
    reproduced: y?.status ?? 'missing',
    sameStatus: x?.status === y?.status,
    inkCommitted: inkC,
    inkReproduced: inkR,
    inkDelta: inkC !== undefined && inkR !== undefined ? Math.round((inkR - inkC) * 100) / 100 : null,
    inkWithinTolerance:
      inkC !== undefined && inkR !== undefined ? Math.abs(inkR - inkC) <= tol : false,
  });
}
const reproduced = rows.every((r) => r.sameStatus);
const result = {
  reproduced,
  inkTolerance: tol,
  committedVerdict: committed.summary.verdict,
  reproducedVerdict: repro.summary.verdict,
  screens: rows,
  environment: repro.environment,
};
const md = [
  `### Does the committed proof reproduce on this runner? ${reproduced ? 'YES, every verdict matches' : 'NO, verdicts differ'}`,
  '',
  `Committed: ${committed.summary.pass}/${committed.summary.total} pass (${committed.generated}). Reproduced: ${repro.summary.pass}/${repro.summary.total} pass.`,
  '',
  '| Screen | Committed | Reproduced | Ink committed | Ink reproduced | Delta |',
  '|---|---|---|---|---|---|',
  ...rows.map(
    (r) =>
      `| ${r.id} | ${r.committed} | ${r.reproduced}${r.sameStatus ? '' : ' (differs)'} | ${r.inkCommitted ?? ''} | ${r.inkReproduced ?? ''} | ${r.inkDelta ?? ''}${r.inkDelta !== null && !r.inkWithinTolerance ? ` (over ${tol})` : ''} |`,
  ),
  '',
].join('\n');
console.log(md);
if (flag('--out')) fs.writeFileSync(flag('--out'), `${JSON.stringify(result, null, 2)}\n`);
if (flag('--md')) fs.writeFileSync(flag('--md'), md);
process.exit(reproduced ? 0 : 3);
