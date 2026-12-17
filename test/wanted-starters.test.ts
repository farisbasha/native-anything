import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { loadWanted, type WantedFile } from '../src/core/packs/wanted.js';

// scripts/wanted/starters.txt: the wanted pairs that get an issue first. Each must be open, small, provable today, and
// together they must cover the kinds of migration contributors come for.
const repo = path.resolve(import.meta.dirname, '../..');
const file = loadWanted(repo) as WantedFile;
const ids = fs
  .readFileSync(path.join(repo, 'scripts/wanted/starters.txt'), 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'));

test('starter pairs: 20 to 30 open pairs of size S or M that the judge can prove today', () => {
  assert.ok(ids.length >= 20 && ids.length <= 30, `${ids.length} starters`);
  assert.equal(new Set(ids).size, ids.length, 'no duplicates');
  for (const id of ids) {
    const e = file.entries.find((x) => x.id === id);
    assert.ok(e, `${id} is not in packs/wanted.yaml`);
    assert.notEqual(e.proof, 'gap', `${id}: not provable`);
    assert.ok(!e.gap, `${id}: ${e.gap}`);
    assert.ok(e.difficulty === 'S' || e.difficulty === 'M', `${id}: difficulty ${e.difficulty}`);
    assert.ok(!fs.existsSync(path.join(repo, 'packs', id)), `${id} already has a pack`);
    assert.ok(!e.claim, `${id} is claimed`);
  }
});

test('starter pairs cover web, backend, Rust or Go, and mobile', () => {
  const of = (id: string) => file.entries.find((x) => x.id === id);
  const rustGo = ids.filter((id) =>
    ['axum', 'actix-web', 'gin', 'go', 'echo', 'fiber'].includes(of(id)?.to.framework ?? ''),
  );
  const count = (f: (id: string) => boolean) => ids.filter(f).length;
  assert.ok(count((id) => of(id)?.proof === 'web') >= 5, 'web');
  assert.ok(count((id) => of(id)?.proof === 'api' && !rustGo.includes(id)) >= 5, 'backend');
  assert.ok(rustGo.length >= 3, 'Rust or Go');
  assert.ok(count((id) => of(id)?.category === 'mobile') >= 2, 'mobile');
});

test('the issue form for every other pair exists and names the pack path', () => {
  const form = fs.readFileSync(path.join(repo, '.github/ISSUE_TEMPLATE/claim_wanted.yml'), 'utf8');
  assert.match(form, /^name: Claim a wanted migration$/m);
  assert.match(form, /harness\/contrib\/pack\.md/);
  assert.match(fs.readFileSync(path.join(repo, '.github/labels.yml'), 'utf8'), /- name: "claim"/);
});
