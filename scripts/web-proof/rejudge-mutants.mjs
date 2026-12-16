#!/usr/bin/env node
// Re-judges a folder of seeded-defect captures with the CURRENT judge and prints one row per defect:
//   name <TAB> structural <TAB> pixel (default thresholds) <TAB> pixel strict (budget = noise floor) <TAB> combined default
// "combined default" is what a user without a strict budget gets: the pair fails when the structural check OR the default
// pixel check fails. No browser is needed: both sides are captures (data).
// Usage: node scripts/web-proof/rejudge-mutants.mjs <dir> [--device desktop-1280] [--rwa dist/src/cli.js]
//   <dir>/original-a, <dir>/original-b          the original captured twice (the second is the noise pair)
//   <dir>/<defect>/out  or  <dir>/<defect>      the port with one seeded defect, captured with the same flow
// The capture folders are what packs/*/examples/*/mutants.sh keeps as <workdir>/mutants/<defect>/out.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { device: { type: 'string', default: 'desktop-1280' }, rwa: { type: 'string' } },
});
const dir = path.resolve(positionals[0] ?? '');
const rwa = path.resolve(values.rwa ?? path.join(root, 'dist/src/cli.js'));
if (!positionals[0] || !fs.existsSync(path.join(dir, 'original-a'))) {
  console.error('usage: rejudge-mutants.mjs <dir with original-a, original-b and one folder per defect> [--device d] [--rwa cli.js]');
  process.exit(2);
}
const ref = path.join(dir, 'original-a');
const noise = `${ref},${path.join(dir, 'original-b')}`;
const verdict = (args) => {
  const r = spawnSync('node', [rwa, 'web', 'compare', ref, ...args, '--json'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  try {
    const states = JSON.parse(r.stdout).states;
    return Object.values(states).some((s) => s.verdict === 'fail') ? 'fail' : 'pass';
  } catch {
    return 'error';
  }
};
const defects = fs
  .readdirSync(dir, { withFileTypes: true })
  .filter((e) => e.isDirectory() && !e.name.startsWith('original'))
  .map((e) => e.name)
  .sort();
console.log(['defect', 'structural', 'pixel', 'pixel-strict', 'combined-default'].join('\t'));
for (const name of defects) {
  const port = fs.existsSync(path.join(dir, name, 'out')) ? path.join(dir, name, 'out') : path.join(dir, name);
  const s = verdict([port]);
  const p = verdict([port, '--pixel', '--device', values.device, '--tolerant']);
  const q = verdict([port, '--pixel', '--device', values.device, '--noise', noise]);
  console.log([name, s, p, q, s === 'fail' || p === 'fail' ? 'fail' : s === 'error' || p === 'error' ? 'error' : 'pass'].join('\t'));
}
