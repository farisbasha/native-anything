#!/usr/bin/env node
// Run every compiled test: dist/test/**/*.test.js, any depth. A new test folder needs no package.json edit.
// Usage: node scripts/test.mjs [substring ...]   (only files whose path contains a substring)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function findTests(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) findTests(p, out);
    else if (e.name.endsWith('.test.js')) out.push(p);
  }
  return out.sort();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const filters = process.argv.slice(2);
  const files = findTests(path.join(root, 'dist', 'test')).filter(
    (f) => filters.length === 0 || filters.some((s) => f.includes(s)),
  );
  if (files.length === 0) {
    console.error('no test files found (did the build run?)');
    process.exit(1);
  }
  const r = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit', cwd: root });
  process.exit(r.status ?? 1);
}
