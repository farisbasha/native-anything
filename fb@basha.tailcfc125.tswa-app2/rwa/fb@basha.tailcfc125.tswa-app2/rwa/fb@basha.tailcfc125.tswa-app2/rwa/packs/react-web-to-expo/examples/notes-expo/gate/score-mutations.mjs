// Scores the seeded-defect run: node score-mutations.mjs <out-dir>
import fs from 'node:fs';

const out = process.argv[2] ?? 'out/mut';
const expect = {
  'missing-text': ['missing'],
  'changed-text': ['text'],
  'missing-control': ['missing'],
  'extra-text': ['extra'],
  'swapped-order': ['order', 'position'],
  'shifted-block': ['position'],
  'larger-type': ['size'],
  'smaller-control': ['size'],
  'wrong-text-color': ['color'],
  'wrong-background': ['background'],
};
let caught = 0;
const rows = [];
for (const [d, kinds] of Object.entries(expect)) {
  const f = `${out}/${d}.report.json`;
  if (!fs.existsSync(f)) { rows.push(`| ${d} | not run | | |`); continue; }
  const r = JSON.parse(fs.readFileSync(f, 'utf8')).states.list;
  const got = [...new Set(r.findings.map((x) => x.kind))];
  // This sample's faithful port fails on `role` findings alone (link vs button, see the proof), so a defect counts as
// caught when a finding of the expected kind appears; `role` findings are the faithful baseline and are not counted.
const ok = kinds.some((k) => got.includes(k));
  const named = r.findings.filter((x) => kinds.includes(x.kind)).every((x) => (x.ref || x.cand) && x.hint);
  if (ok) caught++;
  rows.push(`| ${d} | ${ok ? 'caught' : 'MISSED'} | ${got.join(', ') || '-'} | ${named ? 'yes' : 'no'} |`);
}
console.log('| seeded defect | result | finding kinds | named + hint |\n|---|---|---|---|\n' + rows.join('\n'));
console.log(`\ncaught ${caught}/${Object.keys(expect).length}`);
