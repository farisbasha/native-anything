// Turns the JSON of `rwa web compare ... --json` into the markdown table of the proof, splitting out the `role`
// findings: the Android tree cannot tell a link from a button, so a web link always reads "link in the original,
// button in the port" (see the proof). The table shows both the raw verdict and the findings without `role`.
//
//   node summarize.mjs report.json
import fs from 'node:fs';

const report = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const rows = [];
for (const [name, st] of Object.entries(report.states)) {
  const kinds = {};
  for (const f of st.findings) kinds[f.kind] = (kinds[f.kind] ?? 0) + 1;
  const other = st.findings.filter((f) => f.kind !== 'role').length;
  const list = Object.entries(kinds)
    .map(([k, n]) => `${k} ${n}`)
    .join(', ');
  rows.push(
    `| ${name} | ${st.verdict.toUpperCase()} | ${st.counts.matched} of ${st.counts.ref} | ${st.worst.position.toFixed(1)} dp | ${Math.round(st.worst.textSize * 100)} % | ${st.worst.color.toFixed(0)} | ${other} | ${list || '-'} |`,
  );
}
console.log(
  '| State | Verdict | Matched | Worst position | Worst text size | Worst colour | Findings without role | Finding kinds |',
);
console.log('|---|---|---|---|---|---|---|---|');
console.log(rows.join('\n'));
