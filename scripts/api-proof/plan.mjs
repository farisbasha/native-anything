#!/usr/bin/env node
// Lists the API proofs: every examples/*/proof.json. Usage: plan.mjs [pair-id|all] [--cached]  -> JSON matrix for GitHub Actions
// (--cached: only the proofs with a `buildCache`; may be empty).
// A proof folder is the whole contract (docs/api-proofs.md): adding a folder adds a proof, no workflow edit.
import fs from 'node:fs';
import path from 'node:path';

export function listProofs(root) {
  const out = [];
  const ex = path.join(root, 'examples');
  for (const d of fs.existsSync(ex) ? fs.readdirSync(ex).sort() : []) {
    const f = path.join(ex, d, 'proof.json');
    if (!fs.existsSync(f)) continue;
    const p = JSON.parse(fs.readFileSync(f, 'utf8'));
    // buildCache: a file under the port dir whose hash keys the cached build layers ('' = no cache)
    out.push({
      id: p.id,
      folder: d,
      dir: `examples/${d}`,
      newImage: p.newImage,
      portDir: p.portDir,
      failOn: p.failOn,
      buildCache: p.buildCache ?? '',
    });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv[2] || 'all';
  const out = listProofs(path.resolve(import.meta.dirname, '../..'))
    .filter((p) => want === 'all' || p.id === want || p.folder === want)
    .map(({ folder, ...rest }) => rest);
  if (out.length === 0) {
    console.error(`no proof matches "${want}"`);
    process.exit(1);
  }
  console.log(JSON.stringify(process.argv.includes('--cached') ? out.filter((p) => p.buildCache) : out));
}
