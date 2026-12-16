import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const run = (file: string, args: string[], env: Record<string, string> = {}) =>
  spawnSync(process.execPath, [file, ...args], {
    encoding: 'utf8',
    env: { ...process.env, REWRITE_ANYTHING_QUIET_DEPRECATION: '', ...env },
  });

test('the nativeany bin points at the deprecation entry, rwa and rewrite-anything do not', () => {
  assert.equal(pkg.bin.nativeany, 'dist/src/nativeany.js');
  assert.equal(pkg.bin.rwa, 'dist/src/cli.js');
  assert.equal(pkg.bin['rewrite-anything'], 'dist/src/cli.js');
});

test('nativeany prints one hint on stderr, keeps stdout clean and runs the same CLI', () => {
  const old = run(path.join(root, 'dist/src/nativeany.js'), ['--version']);
  assert.equal(old.status, 0, old.stderr);
  assert.equal(old.stdout.trim(), pkg.version);
  assert.match(old.stderr, /nativeany is deprecated: use `rwa`/);
  assert.equal(old.stderr.trim().split('\n').length, 1);
  const quiet = run(path.join(root, 'dist/src/nativeany.js'), ['--version'], {
    REWRITE_ANYTHING_QUIET_DEPRECATION: '1',
  });
  assert.equal(quiet.stderr, '');
  const rwa = run(path.join(root, 'dist/src/cli.js'), ['--version']);
  assert.equal(rwa.stderr, '');
});

/** Lay out node_modules like a user's install: the pointer package next to a rewrite-anything whose bin map is `bins`. */
function install(bins: Record<string, string>) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-pointer-'));
  const nm = path.join(dir, 'node_modules');
  const ra = path.join(nm, 'rewrite-anything');
  fs.mkdirSync(nm, { recursive: true });
  fs.cpSync(path.join(root, 'packages/native-anything'), path.join(nm, 'native-anything'), {
    recursive: true,
  });
  fs.mkdirSync(ra);
  // a copy of the real manifest with the given bins, sharing the built files
  fs.writeFileSync(path.join(ra, 'package.json'), JSON.stringify({ ...pkg, bin: bins }));
  fs.symlinkSync(path.join(root, 'dist'), path.join(ra, 'dist'), 'dir');
  fs.symlinkSync(path.join(root, 'templates'), path.join(ra, 'templates'), 'dir');
  return { dir, bin: path.join(nm, 'native-anything/bin/nativeany.js') };
}

test('the pointer package works with the current rewrite-anything', () => {
  const { dir, bin } = install(pkg.bin);
  try {
    const r = run(bin, ['--version']);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), pkg.version);
    assert.match(r.stderr, /nativeany is deprecated/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the pointer package still works after rewrite-anything removes its own nativeany bin', () => {
  const { nativeany: _gone, ...rest } = pkg.bin as Record<string, string>;
  const { dir, bin } = install(rest);
  try {
    const r = run(bin, ['--version']);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), pkg.version);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the pointer package says what to do when rewrite-anything is missing', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-pointer-none-'));
  try {
    fs.cpSync(path.join(root, 'packages/native-anything'), path.join(dir, 'native-anything'), {
      recursive: true,
    });
    const r = run(path.join(dir, 'native-anything/bin/nativeany.js'), ['--version']);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /npm i -g rewrite-anything/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the pointer manifest is publishable: nativeany bin only, depends on rewrite-anything, no install scripts', () => {
  const p = JSON.parse(fs.readFileSync(path.join(root, 'packages/native-anything/package.json'), 'utf8'));
  assert.equal(p.name, 'native-anything');
  assert.deepEqual(Object.keys(p.bin), ['nativeany']);
  assert.ok(p.dependencies['rewrite-anything']);
  assert.equal(p.scripts, undefined);
  assert.ok(fs.existsSync(path.join(root, 'packages/native-anything', p.bin.nativeany)));
});
