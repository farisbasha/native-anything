import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const mod = (await import(path.join(root, 'scripts', 'check-boundaries.mjs'))) as {
  violations(t: string, f: string): string[];
  walk(d: string): string[];
};

test('the boundary lint flags a core import of a mode', () => {
  assert.equal(mod.violations("import { x } from '../modes/app/run.js';", 'a.ts').length, 1);
  assert.equal(mod.violations("const m = await import('../../modes/api/x.js');", 'a.ts').length, 1);
  assert.equal(mod.violations("import { x } from './types.js';", 'a.ts').length, 0);
});

test('src/core imports nothing from src/modes', () => {
  const bad = mod
    .walk(path.join(root, 'src', 'core'))
    .flatMap((f) => mod.violations(fs.readFileSync(f, 'utf8'), f));
  assert.deepEqual(bad, []);
});

test('package.json exports only the manifest and the schemas', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.deepEqual(Object.keys(pkg.exports).sort(), ['./package.json', './schema/*']);
  assert.ok(fs.existsSync(path.join(root, 'dist', 'src', 'core', 'schema', 'parity-report.v0.json')));
});
