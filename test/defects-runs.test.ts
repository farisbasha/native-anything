import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { newestDefectTable, uncitedDefectSections } from '../src/core/packs/defects-runs.js';
import { notePaths, packDone } from '../src/core/packs/done.js';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');

const table = (result = 'caught') =>
  `| Id | Defect | Result | Why missed |\n|---|---|---|---|\n| a | one | ${result} | |\n| b | two | missed | masked |\n`;

describe('DEFECTS.md: a scored section cites its hosted run (#651)', () => {
  it('flags a scored table with no run id', () => {
    const got = uncitedDefectSections(`# Planted defects\n\nRan on my laptop.\n\n${table()}`);
    assert.deepEqual(got, [{ heading: 'Planted defects', line: 1 }]);
  });

  it('accepts a run id in the section, in a subsection, or above it', () => {
    assert.deepEqual(
      uncitedDefectSections(`# Planted defects\n\n${table()}\nHow it ran: run 50225469244.\n`),
      [],
    );
    assert.deepEqual(
      uncitedDefectSections(
        `# Planted defects\n\n${table()}\n## How it ran\n\nweb-mutants run 50225469244\n`,
      ),
      [],
    );
    assert.deepEqual(
      uncitedDefectSections(`# Planted defects\n\nHosted run 50225469244.\n\n## Results\n\n${table()}`),
      [],
    );
    assert.deepEqual(
      uncitedDefectSections(
        `# D\n\n${table()}\nSee https://github.com/o/r/actions/runs/123456 for the log.\n`,
      ),
      [],
    );
  });

  it('does not take a run cited by a sibling section, a date or a commit for a citation', () => {
    const text = `# Planted defects\n\n## Web\n\nRun 50176897577.\n\n## All planted defects\n\nOn 18 December 2026 at fd15aa7e, 1734567890.5 s.\n\n${table()}`;
    assert.deepEqual(uncitedDefectSections(text), [{ heading: 'All planted defects', line: 7 }]);
  });

  it('accepts an old section marked "no run cited", and checks each section on its own', () => {
    const text = `# Planted defects\n\n## First run (local, no run cited)\n\n${table()}\n## Second run\n\n${table('error')}`;
    assert.deepEqual(uncitedDefectSections(text, { allowUncitedMarker: true }), [
      { heading: 'Second run', line: 10 },
    ]);
    // a new pack (rwa pack done) cannot use the marker
    assert.equal(uncitedDefectSections(text).length, 2);
  });

  it("does not let an old section's marker cover a newer table under it", () => {
    const text = `# Planted defects\n\nA local run, no run cited.\n\n${table()}\n## Hosted re-run\n\n${table()}`;
    assert.deepEqual(uncitedDefectSections(text, { allowUncitedMarker: true }), [
      { heading: 'Hosted re-run', line: 10 },
    ]);
    // nor a newer section's run id cover the old table above it
    const later = `# Planted defects\n\n${table()}\n## Hosted re-run\n\nRun 50225469244.\n\n${table()}`;
    assert.deepEqual(uncitedDefectSections(later), [{ heading: 'Planted defects', line: 1 }]);
  });

  it('ignores tables without a scored Result column and a run id inside a comment', () => {
    assert.deepEqual(uncitedDefectSections('# D\n\n| Id | Where |\n|---|---|\n| a | b |\n'), []);
    assert.deepEqual(uncitedDefectSections(`# D\n\n| Id | Result |\n|---|---|\n| a | TODO |\n`), []);
    assert.deepEqual(uncitedDefectSections(`# D\n<!-- run 50225469244 -->\n${table()}`), [
      { heading: 'D', line: 1 },
    ]);
  });
});

describe('rwa pack done: the planted-defects line names uncited sections', () => {
  it('fails the line while a scored section cites no run', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-defects-runs-'));
    try {
      const proof = path.join(root, 'packs', 'demo-to-demo', 'proof');
      fs.mkdirSync(proof, { recursive: true });
      fs.writeFileSync(
        path.join(proof, 'DEFECTS.md'),
        `# Planted defects\n\n${table()}| c | three | caught | |\n`,
      );
      const line = () =>
        packDone(root, 'demo-to-demo', { git: () => undefined }).lines.find((l) =>
          l.label.startsWith('DEFECTS.md'),
        );
      assert.match(line()?.label ?? '', /"Planted defects" \(line 1\) cites no hosted run/);
      assert.equal(line()?.ok, false);
      fs.appendFileSync(path.join(proof, 'DEFECTS.md'), '\nHow it ran: web-mutants run 50225469244.\n');
      assert.equal(line()?.ok, true, line()?.label);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('DEFECTS.md: the table a pack is scored by is the newest cited run that lists every defect', () => {
  const first = `# Planted defects\n\n| Id | Defect | Result | Why missed |\n|---|---|---|---|\n| a | one | caught | |\n| b | two | caught | |\n| c | three | missed | masked |\n\nLocal run, no run cited.\n`;
  const rescoreTwo = `\n## Re-run of two rows (run 50371037777)\n\n| Id | Result | Why missed |\n|---|---|---|\n| a | error | not judged |\n| c | missed | masked |\n`;
  const full = (r: string[]) =>
    `\n## Hosted re-run (run 50400053056)\n\n| Id | Defect | Result | Why missed |\n|---|---|---|---|\n| a | one | ${r[0]} | |\n| b | two | ${r[1]} | x |\n| c | three | ${r[2]} | x |\n`;
  const results = (t: { header: string[]; rows: string[][] }) =>
    t.rows.map((r) => r[t.header.indexOf('result')]);

  it('takes the first table when no later section re-scores the whole set', () => {
    assert.deepEqual(results(newestDefectTable(first)), ['caught', 'caught', 'missed']);
    assert.deepEqual(results(newestDefectTable(first + rescoreTwo)), ['caught', 'caught', 'missed']);
  });

  it('takes the newest full table that cites a run', () => {
    const t = newestDefectTable(first + rescoreTwo + full(['caught', 'missed', 'missed']));
    assert.equal(t.heading, 'Hosted re-run (run 50400053056)');
    assert.deepEqual(results(t), ['caught', 'missed', 'missed']);
    const two = newestDefectTable(
      first + full(['caught', 'missed', 'missed']) + full(['error', 'caught', 'caught']),
    );
    assert.deepEqual(results(two), ['error', 'caught', 'caught']);
  });

  it('never takes a later table that cites no run', () => {
    const uncited = full(['missed', 'missed', 'missed']).replace(' (run 50400053056)', '');
    assert.deepEqual(results(newestDefectTable(first + uncited)), ['caught', 'caught', 'missed']);
  });

  it('the site counts planted defects from that table', async () => {
    const { plantedDefects } = (await import(path.join(repoRoot, 'site/scripts/lib/model.mjs'))) as {
      plantedDefects: (...a: unknown[]) => { caught: number; total: number; errors: number } | undefined;
    };
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-site-defects-'));
    try {
      fs.mkdirSync(path.join(root, 'packs', 'p', 'proof'), { recursive: true });
      fs.writeFileSync(
        path.join(root, 'packs', 'p', 'proof', 'DEFECTS.md'),
        first + full(['caught', 'error', 'missed']),
      );
      const got = plantedDefects(root, 'p', newestDefectTable, notePaths);
      assert.deepEqual([got?.caught, got?.total, got?.errors], [1, 2, 1]);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
