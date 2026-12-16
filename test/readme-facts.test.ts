import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const mod = (await import(path.join(root, 'scripts', 'readme-facts.mjs'))) as {
  streaklyTable(board: unknown): string;
  syncReadme(readme: string, o: { version: string; board: unknown }): string;
};
const board = JSON.parse(
  fs.readFileSync(path.join(root, 'examples/streakly-swiftui/proof/board.json'), 'utf8'),
);

test('the README version banner and Streakly table match package.json and the committed board', () => {
  const r = spawnSync(process.execPath, [path.join(root, 'scripts', 'readme-facts.mjs')], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
});

test('syncing rewrites a stale version and a stale table, and nothing else', () => {
  const readme = [
    'format may still change (`0.2.0-alpha`).',
    '',
    '<!-- readme:streakly:start -->',
    '| old |',
    '<!-- readme:streakly:end -->',
    '',
    'tail 1.2.3',
  ].join('\n');
  const out = mod.syncReadme(readme, { version: '9.9.9-alpha.1', board });
  assert.match(out, /change \(`9\.9\.9-alpha\.1`\)\./);
  assert.match(out, /\| Settings \| `\/settings` \| 89\.25% \| 98\.94% \| 9 \+ 5 of 14 \| 5 \| PASS \|/);
  assert.ok(out.endsWith('tail 1.2.3'));
  assert.equal(mod.syncReadme(out, { version: '9.9.9-alpha.1', board }), out, 'idempotent');
});

test('a screen without a README label is an error, not a silently dropped row', () => {
  const b = {
    screens: [
      { screen: 'mystery', route: '/m', firstInk: 1, ink: 2, iterations: 1, status: 'pass', frames: {} },
    ],
  };
  assert.throws(() => mod.streaklyTable(b), /no README label/);
});

test('a moved banner sentence or missing markers fail loudly instead of passing as a no-op', () => {
  const table = '<!-- readme:streakly:start -->\n| old |\n<!-- readme:streakly:end -->';
  assert.throws(() => mod.syncReadme(table, { version: '1.0.0', board }), /banner sentence/);
  assert.throws(
    () => mod.syncReadme('format may still change (`1.0.0`).', { version: '1.0.0', board }),
    /streakly/,
  );
  const sync = (mod as unknown as { syncPacks(r: string, t: string): string }).syncPacks;
  assert.throws(() => sync('no table', '| x |'), /readme:packs/);
  assert.equal(
    sync('a\n<!-- readme:packs:start -->\nold\n<!-- readme:packs:end -->\nb', '| new |'),
    'a\n<!-- readme:packs:start -->\n| new |\n<!-- readme:packs:end -->\nb',
  );
});
