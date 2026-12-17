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

/**
 * Why a plan cannot be recorded, or '' when it can. The ledger keeps one entry per pack, run and application, so two proofs of one
 * pack in the same run must name different applications (`app` in web-proof.json; none = the pack's first application).
 */
export function planConflict(proofs) {
  const seen = new Map();
  for (const p of proofs) {
    const k = `${p.pack}\u0000${p.app ?? ''}`;
    if (seen.has(k))
      return `${seen.get(k)} and ${p.dir} both prove ${p.app ? `application "${p.app}"` : 'the first application'} of pack ${p.pack}: one run records one entry per pack and application, so give one of them its own "app" in web-proof.json`;
    seen.set(k, p.dir);
  }
  return '';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv[2] || 'all';
  const all = listProofs(path.resolve(import.meta.dirname, '../..'));
  const out = all.filter((p) => want === 'all' || p.id === want || p.pack === want || p.dir === want || p.dir.endsWith(`/${want}`));
  if (out.length === 0) {
    console.error(`no web proof matches "${want}". Known: ${all.map((p) => `${p.pack} (${p.id})`).join(', ')}`);
    process.exit(1);
  }
  const conflict = planConflict(out);
  if (conflict) {
    console.error(`cannot run "${want}": ${conflict}`);
    process.exit(1);
  }
  console.log(JSON.stringify(out));
}
