import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const summary = (dir: string) =>
  JSON.parse(read(`examples/${dir}/parity/parity-report.v0.json`)).summary as { pass: number; total: number };

// The site pages that state the app-mode screen counts, and the committed report each row must name.
const pages = ['site/src/content/docs/app-mode/index.md', 'site/src/content/docs/roadmap.md'];
const rows = [
  { dir: 'streakly-swiftui', row: /iOS|SwiftUI/ },
  { dir: 'streakly-compose', row: /Android|Compose/ },
];

for (const page of pages)
  for (const { dir, row } of rows)
    test(`${page}: the ${dir} row states the committed count and links its report`, () => {
      const s = summary(dir);
      const line = read(page)
        .split('\n')
        .find((l) => l.startsWith('|') && row.test(l.split('|')[1] ?? ''));
      assert.ok(line, `no table row for ${dir}`);
      assert.ok(
        line.includes(`${s.pass} of ${s.total}`),
        `row should say "${s.pass} of ${s.total}": ${line}`,
      );
      assert.ok(
        line.includes(`examples/${dir}/parity/parity-report.v0.json`),
        `row should link the ${dir} report`,
      );
    });

test('boards.md names the committed Compose count, not a stale one', () => {
  const s = summary('streakly-compose');
  assert.ok(
    read('site/src/content/docs/boards.md').includes(`${s.pass} of ${s.total} screens pass on a Samsung`),
  );
});
