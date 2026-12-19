import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { tmpRoot } from './helpers/pack.js';

// scripts/web-proof/mutants-lib.sh `defect_logs`: a planted defect whose port did not build was scored `error` with no reason kept
// (nextjs-pages-to-app-router PW1, runs 50408822777 and 50423521024). The tails of its step logs now go to stdout, which the hosted
// workflow keeps in mutants.log.
const lib = path.resolve(import.meta.dirname, '../../scripts/web-proof/mutants-lib.sh');
const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const run = (dir: string, n?: number) =>
  spawnSync('bash', ['-c', `. "${lib}"; defect_logs "${dir}" ${n ?? ''}`], { encoding: 'utf8' });

describe('web mutants: the logs of a defect that did not run', () => {
  it('prints the last lines of each step log, in step order, and skips missing ones', () => {
    const dir = path.join(tmp, 'PW1-page-session-lost');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'build.log'),
      `${Array.from({ length: 100 }, (_, i) => `line ${i + 1}`).join('\n')}\nType error: x\n`,
    );
    fs.writeFileSync(path.join(dir, 'judge.log'), 'judge failed\n');
    const r = run(dir, 3);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /PW1-page-session-lost: last 3 lines of build\.log/);
    assert.match(r.stdout, /line 99\nline 100\nType error: x/);
    assert.doesNotMatch(r.stdout, /line 98\b/);
    assert.doesNotMatch(r.stdout, /capture\.log/);
    assert.ok(r.stdout.indexOf('build.log') < r.stdout.indexOf('judge.log'));
  });

  it('cuts very long lines and prints nothing for a folder without logs', () => {
    const dir = path.join(tmp, 'long');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'build.log'), `${'x'.repeat(1000)}\n`);
    const out = run(dir).stdout.split('\n')[1] ?? '';
    assert.equal(out.length, 400);
    const empty = path.join(tmp, 'empty');
    fs.mkdirSync(empty, { recursive: true });
    assert.equal(run(empty).stdout, '');
  });
});
