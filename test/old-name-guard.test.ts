import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';

// The project is rewrite-anything everywhere: no tracked file (path or content) may carry the pre-rename name.
// Compatibility code reads old files without spelling the name (src/core/legacy-names.ts).
const repo = path.resolve(import.meta.dirname, '../..');
const scan = (await import(path.join(repo, 'scripts/old-name-scan.mjs'))) as {
  OLD_NAME: RegExp;
  ALLOW: string[];
  scanOldName: (root: string) => { file: string; line: number; text: string }[];
  JARGON: RegExp;
  jargonExempt: (file: string) => boolean;
  scanJargon: (root: string) => { file: string; line: number; text: string }[];
};

test('no tracked file carries the pre-rename name', () => {
  const hits = scan.scanOldName(repo);
  assert.deepEqual(
    hits.map((h) => `${h.file}:${h.line}: ${h.text}`),
    [],
    'rename these (see src/core/legacy-names.ts for read-only compatibility)',
  );
});

test('the pattern catches every spelling and leaves the new names alone', async () => {
  const { LEGACY_CONFIG_FILE, LEGACY_ROUTE_KEY, LEGACY_WORK_DIR } = await import(
    '../src/core/legacy-names.js'
  );
  for (const s of [
    LEGACY_CONFIG_FILE,
    LEGACY_ROUTE_KEY,
    LEGACY_WORK_DIR,
    LEGACY_WORK_DIR.slice(1).toUpperCase(),
  ])
    assert.match(s, scan.OLD_NAME);
  for (const s of [
    'rewrite-anything',
    'RwaRoute',
    '.rewrite-anything',
    'RWA_OUT_DIR',
    'native app',
    'NativeApp',
    'any',
  ])
    assert.doesNotMatch(s, scan.OLD_NAME);
  assert.deepEqual(scan.ALLOW, []);
});

test('no user-facing file says "parity" (say prove, proof report, match)', () => {
  const hits = scan.scanJargon(repo);
  assert.deepEqual(
    hits.map((h) => `${h.file}:${h.line}: ${h.text}`),
    [],
    'reword these: rwa prove, proof report, match, looks the same / works the same',
  );
});

test('the jargon scan covers help, snapshots, docs and packs, and skips code and kept evidence', () => {
  for (const f of [
    'README.md',
    'docs/ci.md',
    'packs/x/SKILL.md',
    'src/cli-help.ts',
    'test/expected/cli-surface.json',
    'action.yml',
  ])
    assert.equal(scan.jargonExempt(f), false, f);
  for (const f of [
    'src/commands/index.ts',
    'test/ci.test.ts',
    'CHANGELOG.md',
    'examples/a/proof/proof-report.v0.json',
  ])
    assert.equal(scan.jargonExempt(f), true, f);
  assert.match('Parity', scan.JARGON);
});
