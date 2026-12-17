#!/usr/bin/env node
// Writes <proof-dir>/DEFECTS.md from rig/mutants.json (the planted defects) and results/mutants.json (what the hosted run found).
//   node scripts/api-proof/defects-md.mjs examples/api-express-to-fastify [--run <actions run url>] [--args "--no-probes --noise-runs 0"]
// A missed defect needs a missReason in the table; a caught one lists the first finding the proof reported.
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const opt = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
const dir = path.resolve(argv.find((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--')) ?? '.');
const proof = JSON.parse(fs.readFileSync(path.join(dir, 'proof.json'), 'utf8'));
const table = JSON.parse(fs.readFileSync(path.join(dir, 'rig/mutants.json'), 'utf8'));
const results = JSON.parse(fs.readFileSync(path.join(dir, proof.outDir, 'mutants.json'), 'utf8'));
const byId = new Map(results.mutants.map((m) => [m.id, m]));
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const rows = [];
let caught = 0;
for (const d of table.defects) {
  const r = byId.get(d.id);
  if (!r || r.caught === undefined) throw new Error(`${d.id}: no result`);
  if (r.caught) caught++;
  else if (!d.missReason) throw new Error(`${d.id}: missed without a missReason`);
  rows.push(
    `| ${d.id} | ${cell(d.defect)} | ${d.file} | ${r.caught ? 'caught' : 'missed'} | ${cell(r.caught ? `${r.findings} finding(s): ${r.firstFinding}` : d.missReason)} |`,
  );
}
const base = byId.get('baseline-unmodified');
const out = `# Planted defects: ${proof.id}

Fourteen realistic porting mistakes, planted one at a time in a copy of \`port/\`, the port rebuilt and restarted, the proof run
against the original, and the result recorded (runner: [scripts/api-proof/mutants.mjs](../../scripts/api-proof/mutants.mjs), table:
[rig/mutants.json](rig/mutants.json), raw result: [${proof.outDir}/mutants.json](${proof.outDir}/mutants.json)). "Caught" = the proof
reports at least one finding (not waived, not noise, not a cascade). The table was committed before the first run; no patch, threshold or
tolerance was changed after a result was seen. The reasons for a miss were written after the run and are in the \`missReason\` field.

A control run comes first: the untouched port, same arguments. It reported ${base?.findings ?? '?'} finding(s)${base && base.caught === false ? ', so a "caught" below is the defect, not flakiness' : ' (NOT clean: read the raw result)'}.

| Id | Defect | File | Result | What the proof reported, or why it missed |
|---|---|---|---|---|
${rows.join('\n')}

**${caught} of ${table.defects.length} caught.**

How it ran: ${opt('run') ? `[hosted run](${opt('run')}), ` : ''}\`api-mutants.yml\` on a GitHub-hosted ubuntu runner with Docker, \`rwa prove api ${opt('args') ?? '--no-probes --noise-runs 0'}\`.
Reproduce: \`scripts/api-proof/mutants.mjs examples/${path.basename(dir)}\` (Linux with Docker).
`;
fs.writeFileSync(path.join(dir, 'DEFECTS.md'), out);
console.log(`${path.basename(dir)}: ${caught}/${table.defects.length} caught`);
