import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, it } from 'node:test';

import { appendEvent } from '../../src/core/harness/journal.js';
import { loadPlan } from '../../src/core/harness/plan.js';
import { outOfScopeChanges, writePortBaseline } from '../../src/core/harness/prove.js';
import { makeProject, passSetup, recordRun } from './project.js';

// The shorter harness (docs/harness.md): what `rwa next` asks of a single agent, and the checks that stay.
//   npm run build && node --test dist/test/harness/lean.test.js
const cli = path.resolve(import.meta.dirname, '../../src/cli.js');
const next = (cwd: string, ...args: string[]) =>
  JSON.parse(spawnSync(process.execPath, [cli, 'next', '--json', ...args], { cwd, encoding: 'utf8' }).stdout);

describe('the lean loop', () => {
  it('a single agent is asked to port and prove, not to claim or write mapping rows', () => {
    const p = makeProject();
    passSetup(p.root);
    const n = next(p.root);
    assert.equal(n.phase, 'port');
    assert.doesNotMatch(n.action, /rwa claim|mapping/);
    assert.match(n.action, /then rwa prove a/);
    assert.ok(n.inputs.includes('rwa rules show api   (api mode: every phase on one page)'), n.inputs.join());
    assert.deepEqual(
      n.if_blocked.map((x: string) => x.split(' ').slice(0, 3).join(' ')),
      ['rwa waiver propose', 'rwa block a'],
    );
    p.done();
  });

  it('once another agent holds a unit, the step asks for a claim', () => {
    const p = makeProject();
    passSetup(p.root);
    const expires = new Date(Date.now() + 3600_000).toISOString();
    appendEvent(p.root, 'unit-claimed', { unit: 'b', owner: 'other', expires }, { by: 'other' });
    assert.match(next(p.root, '--unit', 'a').action, /claim this one first \(rwa claim a --as <name>\)/);
    p.done();
  });

  it('sign-off asks for COVERAGE.md first, then only for rwa signoff', () => {
    const p = makeProject();
    passSetup(p.root);
    recordRun(p.root, 'a', 'pass', '0001');
    recordRun(p.root, 'b', 'pass', '0002');
    let n = next(p.root);
    assert.equal(n.phase, 'signoff');
    assert.match(
      n.action,
      /^Every unit is passed or blocked\. First: write \.rewrite-anything\/COVERAGE\.md/,
    );
    assert.equal(n.produce.path, '.rewrite-anything/COVERAGE.md');
    p.write(
      '.rewrite-anything/COVERAGE.md',
      'Checked: GET /a and GET /b on fresh resets. Not reached: uploads, load, the mail sink; tested by hand.\n',
    );
    n = next(p.root);
    assert.match(n.action, /^Every unit is passed or blocked\. Run rwa signoff/);
    assert.equal(n.produce.path, '.rewrite-anything/handover.json');
    p.done();
  });

  it('without a claim, files that belong to no unit are still reported as out of scope', () => {
    const p = makeProject();
    passSetup(p.root);
    const plan = loadPlan(p.root);
    assert.ok(plan);
    writePortBaseline(p.root, plan);
    p.write('new/src/a.ts', 'export const a = 2;\n'); // unit a: in scope for every unit when no one claims
    p.write('new/src/stray.ts', 'export const x = 1;\n'); // no unit, not shared
    const a = plan.units.find((u) => u.id === 'a');
    assert.ok(a);
    assert.deepEqual(outOfScopeChanges(p.root, plan, a), ['new/src/stray.ts']);
    p.done();
  });
});
