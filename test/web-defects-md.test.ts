import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

// scripts/web-proof/defects-md.py turns the results.tsv of web-mutants.yml into DEFECTS.md. A defect whose page never loaded (every
// mutants.sh prints "error" for a state that was not captured) or whose build failed is an error, never caught and never missed.
const repo = path.resolve(import.meta.dirname, '../..');
const run = (rows: string[][], control = ['control-unmodified', 'pass', 'pass', 'pass']) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-wdm-'));
  const tsv = path.join(dir, 'results.tsv');
  fs.writeFileSync(tsv, [control, ...rows].map((r) => r.join('\t')).join('\n') + '\n');
  const desc = path.join(dir, 'desc.json');
  fs.writeFileSync(
    desc,
    JSON.stringify({
      title: 't',
      run: 'r',
      how: 'h',
      rows: Object.fromEntries(rows.map(([id]) => [id, { defect: id, where: 'w', miss: 'reason' }])),
    }),
  );
  const out = path.join(dir, 'DEFECTS.md');
  const r = spawnSync('python3', [path.join(repo, 'scripts/web-proof/defects-md.py'), tsv, desc, out], {
    encoding: 'utf8',
  });
  return { r, md: fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '' };
};

describe('web planted defects (defects-md.py)', () => {
  it('a defect whose page did not load is an error, not caught', () => {
    const { r, md } = run([
      ['caught-one', 'fail', 'fail', 'fail'],
      ['never-loaded', 'error', 'error', 'error'],
    ]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(md, /\| never-loaded \|.*\| error \|/);
    assert.match(md, /\*\*1 of 1 judged defects caught\.\*\*/);
    assert.match(md, /1 not judged \(error/);
  });

  it('a build failure is an error, not caught', () => {
    const { md } = run([['broken-build', 'build-failed', '', '']]);
    assert.match(md, /\| broken-build \|.*\| error \|/);
    assert.match(md, /\*\*0 of 0 judged defects caught\.\*\*/);
  });

  it('a port page that did not render while the clean control rendered it is caught (the defect broke it)', () => {
    const { r, md } = run([['blank-port', 'blank', 'blank', 'blank']]);
    assert.equal(r.status, 0, r.stderr);
    assert.match(md, /\| blank-port \|.*\| caught \| \(the page did not render\)/);
    assert.match(md, /\*\*1 of 1 judged defects caught\.\*\*/);
  });

  it('a harness failure next to a blank page is still an error', () => {
    const { md } = run([['mixed', 'blank', 'error', 'blank']]);
    assert.match(md, /\| mixed \|.*\| error \|/);
  });

  it('without a clean control a blank page is not counted: the script stops', () => {
    const { r } = run(
      [['blank-port', 'blank', 'blank', 'blank']],
      ['control-unmodified', 'blank', 'pass', 'pass'],
    );
    assert.notEqual(r.status, 0);
  });

  it('a failing comparison on a loaded page is still caught', () => {
    const { md } = run([['caught-one', 'fail', 'pass', 'pass']]);
    assert.match(md, /\| caught-one \|.*\| caught \|/);
  });
});
