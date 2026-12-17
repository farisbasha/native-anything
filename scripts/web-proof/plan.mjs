#!/usr/bin/env node
// Lists the web proofs: every packs/*/examples/*/web-proof.json. Usage: plan.mjs [id|pack|folder|all]  -> JSON matrix for GitHub Actions.
// A pair folder is the whole contract (docs/web-proofs.md): adding a folder adds a proof, no workflow edit.
import fs from 'node:fs';
import path from 'node:path';

export function listProofs(root) {
  const out = [];
  const packs = path.join(root, 'packs');
  for (const pack of fs.existsSync(packs) ? fs.readdirSync(packs).sort() : []) {
    const ex = path.join(packs, pack, 'examples');
    if (!fs.existsSync(ex)) continue;
    for (const d of fs.readdirSync(ex).sort()) {
      const f = path.join(ex, d, 'web-proof.json');
      if (!fs.existsSync(f)) continue;
      const p = JSON.parse(fs.readFileSync(f, 'utf8'));
      out.push({
        id: p.id,
        pack: p.pack,
        ...(p.app ? { app: p.app } : {}),
        dir: `packs/${pack}/examples/${d}`,
        portDir: p.portDir,
        buildOriginal: p.buildOriginal,
        buildPort: p.buildPort,
        failOn: p.failOn ?? 'any',
      });
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv[2] || 'all';
  const all = listProofs(path.resolve(import.meta.dirname, '../..'));
  const out = all.filter((p) => want === 'all' || p.id === want || p.pack === want || p.dir === want || p.dir.endsWith(`/${want}`));
  if (out.length === 0) {
    console.error(`no web proof matches "${want}". Known: ${all.map((p) => `${p.pack} (${p.id})`).join(', ')}`);
    process.exit(1);
  }
  console.log(JSON.stringify(out));
}
