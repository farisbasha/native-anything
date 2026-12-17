#!/usr/bin/env node
// Kept for old links: the discover eval runs through `rwa eval` now (evals/discover/README.md, docs/evals.md).
//   node scripts/discover-eval.mjs [args]  ==  rwa eval run discover [args]
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const r = spawnSync(process.execPath, [path.join(root, 'dist', 'src', 'cli.js'), 'eval', 'run', 'discover', ...process.argv.slice(2)], {
  stdio: 'inherit',
});
process.exit(r.status ?? 1);
