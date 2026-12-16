#!/usr/bin/env node
// Kept for old links: the contributor evals run through `rwa eval` now (docs/evals.md).
//   node evals/contrib/run.mjs [args]   ==   rwa eval run contrib [args]
//   node evals/contrib/run.mjs --check  ==   rwa eval check contrib
//   node evals/contrib/run.mjs --canary ==   rwa eval canary
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const sub = args.includes('--canary') ? ['canary'] : args.includes('--check') ? ['check', 'contrib'] : ['run', 'contrib'];
const rest = args.filter((a) => a !== '--canary' && a !== '--check');
const r = spawnSync(process.execPath, [path.join(root, 'dist', 'src', 'cli.js'), 'eval', ...sub, ...(sub[0] === 'run' ? rest : [])], {
  stdio: 'inherit',
});
process.exit(r.status ?? 1);
