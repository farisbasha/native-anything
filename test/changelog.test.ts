import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const mod = (await import(path.join(root, 'scripts', 'changelog.mjs'))) as {
  parseFragment(n: string, t: string): { type: string; body: string };
  render(f: { type: string; body: string; name?: string }[]): string;
  assemble(c: string, v: string, d: string, f: { type: string; body: string; name?: string }[]): string;
  needsFragment(files: string[], body?: string): boolean;
  readFragments(dir?: string): unknown[];
};
const tests = (await import(path.join(root, 'scripts', 'test.mjs'))) as { findTests(d: string): string[] };

test('fragments parse with and without a type', () => {
  assert.equal(mod.parseFragment('a.md', '---\ntype: fix\n---\nFixed it.').type, 'fix');
  assert.equal(mod.parseFragment('b.md', 'Plain.').type, 'change');
  assert.throws(() => mod.parseFragment('c.md', '---\ntype: nope\n---\nx'), /unknown type/);
  assert.throws(() => mod.parseFragment('d.md', '---\ntype: fix\n---\n'), /empty/);
});

test('release folds fragments and old Unreleased text under a version', () => {
  const frags = [mod.parseFragment('a.md', '---\ntype: feature\n---\nNew thing.\nSecond line.')];
  const out = mod.assemble(
    '# Changelog\n\n## Unreleased\n\n- old entry\n\n## 0.1.0\n\n- first\n',
    '0.3.0',
    '2026-12-20',
    frags,
  );
  assert.match(out, /## Unreleased\n\n## 0\.3\.0 \(2026-12-20\)\n\n- old entry/);
  assert.match(out, /### Added\n\n- New thing\.\n {2}Second line\./);
  assert.match(out, /## 0\.1\.0\n\n- first/);
});

test('which pull requests need a fragment', () => {
  assert.equal(mod.needsFragment(['src/cli.ts']), true);
  assert.equal(mod.needsFragment(['src/cli.ts', 'changes/x.md']), false);
  assert.equal(mod.needsFragment(['src/cli.ts'], 'no-changelog: refactor'), false);
  assert.equal(mod.needsFragment(['docs/x.md', 'test/a.test.ts']), false);
  assert.equal(mod.needsFragment(['changes/README.md', 'packs/a/pack.yaml']), true);
  assert.equal(mod.needsFragment(['changes/readme-anything.md', 'packs/a/pack.yaml']), false);
});

test('readFragments picks up readme-prefixed slugs and skips README.md', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-changelog-'));
  try {
    fs.writeFileSync(path.join(dir, 'README.md'), '# Ignored\n');
    fs.writeFileSync(path.join(dir, 'readme-anything.md'), '---\ntype: fix\n---\nPicked up.\n');
    const frags = mod.readFragments(dir) as { name?: string; type: string; body: string }[];
    assert.equal(frags.length, 1);
    assert.equal(frags[0].body, 'Picked up.');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('every committed fragment parses', () => {
  assert.doesNotThrow(() => mod.readFragments(path.join(root, 'changes')));
});

test('test discovery finds nested tests', () => {
  const found = tests.findTests(path.join(root, 'dist', 'test'));
  assert.ok(found.some((f) => f.endsWith(path.join('api', 'config.test.js'))));
  assert.ok(found.length > 10);
  assert.ok(fs.existsSync(found[0]));
});
