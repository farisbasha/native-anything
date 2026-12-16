// Scores the seeded-defect run: node score-mutations.mjs <out-dir> [baseline-report.json]
// A defect counts as caught when the run has a finding the faithful build does not have (same kind, same message) and a finding of the expected kind.
// `link-as-button` is the documented platform limit (docs/web-to-expo.md): a link exposed as a button cannot be seen against Android and is expected NOT to be caught.
import fs from 'node:fs';

const [, , out = 'out/mut', baselineFile = ''] = process.argv;
const expect = {
  'missing-text': ['missing'],
  'changed-text': ['text'],
  'link-to-text': ['missing', 'role'],
  'missing-control': ['missing'],
  'shifted-block': ['position'],
  'larger-type': ['size', 'type-scale'],
  'wrong-background': ['background'],
  'link-as-button': [],
};
const base = baselineFile && fs.existsSync(baselineFile) ? JSON.parse(fs.readFileSync(baselineFile, 'utf8')).states.dashboard.findings : [];
const seen = new Set(base.map((f) => `${f.kind}|${f.message}`));
let caught = 0;
let planted = 0;
const rows = [];
for (const [d, kinds] of Object.entries(expect)) {
  const f = `${out}/${d}.report.json`;
  if (!fs.existsSync(f)) { rows.push(`| ${d} | not run | | |`); continue; }
  const r = JSON.parse(fs.readFileSync(f, 'utf8')).states.dashboard;
  const added = r.findings.filter((x) => !seen.has(`${x.kind}|${x.message}`));
  const got = [...new Set(added.map((x) => x.kind))];
  if (kinds.length === 0) { rows.push(`| ${d} | ${added.length ? 'caught (unexpected)' : 'not caught (expected: platform limit)'} | ${got.join(', ') || '-'} | |`); continue; }
  planted++;
  const ok = kinds.some((k) => got.includes(k));
  const named = added.filter((x) => kinds.includes(x.kind)).every((x) => (x.ref || x.cand) && x.hint);
  if (ok) caught++;
  rows.push(`| ${d} | ${ok ? 'caught' : 'MISSED'} | ${got.join(', ') || '-'} | ${named ? 'yes' : 'no'} |`);
}
console.log('| seeded defect | result | new finding kinds | named + hint |\n|---|---|---|---|\n' + rows.join('\n'));
console.log(`\ncaught ${caught}/${planted}`);
