#!/usr/bin/env node
// Lists the API proofs: every examples/*/proof.json. Usage: plan.mjs [pair-id|all]  -> JSON matrix for GitHub Actions.
// A proof folder is the whole contract (docs/api-proofs.md): adding a folder adds a proof, no workflow edit.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const want = process.argv[2] || 'all';
const out = [];
for (const d of fs.readdirSync(path.join(root, 'examples')).sort()) {
  const f = path.join(root, 'examples', d, 'proof.json');
  if (!fs.existsSync(f)) continue;
  const p = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (want !== 'all' && p.id !== want && d !== want) continue;
  out.push({ id: p.id, dir: `examples/${d}`, newImage: p.newImage, portDir: p.portDir, failOn: p.failOn });
}
if (out.length === 0) {
  console.error(`no proof matches "${want}"`);
  process.exit(1);
}
console.log(JSON.stringify(out));
