#!/usr/bin/env node
// Run every compiled test: dist/test/**/*.test.js, any depth. A new test folder needs no package.json edit.
// Usage: node scripts/test.mjs [substring ...]   (only files whose path contains a substring)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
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

export function readFailures(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return [];
  }
}

/** The end-of-run list: one block per failed test, with its file and the first line of its error. */
export function summary(failed, rootDir) {
  const out = ['', `FAILED TESTS (${failed.length})`];
  for (const f of failed) {
    const file = f.file ? path.relative(rootDir, f.file).replace(/^dist\//, '') : '';
    const first = f.message.split('\n').filter((l) => l.trim()).slice(0, 2).join('  ');
    out.push(`  - ${f.name}`, `      ${file}${f.line ? `:${f.line}` : ''}`, `      ${first}`);
  }
  out.push('', `Run one file: node --test dist/test/<file>.test.js   (or: npm test -- <part of the path>)`, '');
  return out.join('\n');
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
  // The normal reporter streams as before; a second reporter collects the failures so the end of the run can list them.
  const failFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-test-')), 'failures.json');
  const main = process.stdout.isTTY ? 'spec' : 'tap';
  const r = spawnSync(
    process.execPath,
    [
      '--test',
      `--test-reporter=${main}`,
      '--test-reporter-destination=stdout',
      `--test-reporter=${path.join(root, 'scripts', 'test-failures-reporter.mjs')}`,
      `--test-reporter-destination=${failFile}`,
      ...files,
    ],
    { stdio: 'inherit', cwd: root },
  );
  const failed = readFailures(failFile);
  if (failed.length) process.stdout.write(summary(failed, root));
  fs.rmSync(path.dirname(failFile), { recursive: true, force: true });
  process.exit(r.status ?? 1);
}
