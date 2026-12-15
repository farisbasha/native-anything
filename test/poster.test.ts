import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { posterCommand } from '../src/core/poster/commands.js';
import { loadPackPoster, loadProseFacts, loadSelftestFacts } from '../src/core/poster/facts.js';
import { buildAll } from '../src/core/poster/index.js';

const root = path.resolve(import.meta.dirname, '../..');

test('pack poster numbers come from the committed report, not poster.json', () => {
  const p = loadPackPoster(root, 'expo-to-swiftui');
  assert.equal(p.facts?.kind, 'report');
  if (p.facts?.kind !== 'report') return;
  assert.equal(p.facts.total, 5);
  assert.equal(p.facts.pass, 5);
  assert.deepEqual(
    p.facts.items.map((i) => i.label),
    ['Settings', 'New habit', 'Edit habit', 'Today', 'Habit detail'],
  );
  const compose = loadPackPoster(root, 'expo-to-compose').facts;
  assert.equal(compose?.kind === 'report' && compose.pass, 0);
});

test('web pack has no report: numbers are parsed from its proof README tables', () => {
  const f = loadProseFacts(root, 'packs/react-web-to-expo/proof/README.md');
  assert.deepEqual(
    f?.rows.map((r) => r.value),
    ['5 of 5', '10 of 10'],
  );
});

test('selftest facts match docs/trust/selftest.json', () => {
  const s = loadSelftestFacts(root);
  assert.equal(s.planted.trials, 115);
  assert.ok(s.planted.catchRate > 0);
});

test('buildAll yields well-formed SVGs with titles and no third-party colours', () => {
  const files = buildAll(root);
  assert.ok(files.length >= 25);
  for (const f of files) {
    assert.ok(f.svg.startsWith('<svg'), f.file);
    assert.ok(/<title id="t">.+<\/title>/.test(f.svg), `${f.file} has no title`);
    assert.ok(!/#61DAFB|#F05138|#3DDC84|#4630EB/i.test(f.svg), `${f.file} uses a third-party brand colour`);
    const opens = (f.svg.match(/<g[ >]/g) ?? []).length;
    assert.equal(opens, (f.svg.match(/<\/g>/g) ?? []).length, `${f.file} has unbalanced <g>`);
  }
});

test('rwa poster writes an svg for a pack', () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-poster-')), 'p.svg');
  const log = console.log;
  console.log = () => {};
  try {
    assert.equal(posterCommand(['expo-to-swiftui'], { out, theme: 'light' }, root), 0);
  } finally {
    console.log = log;
  }
  const svg = fs.readFileSync(out, 'utf8');
  assert.match(svg, /98\.94%/);
  assert.equal(posterCommand(['nope'], {}, root), 1);
});
