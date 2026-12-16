import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { localRuleHint } from '../../src/commands/prove.js';
import { validateArtifactFile } from '../../src/core/harness/artifacts.js';
import { appendEvent, readJournal } from '../../src/core/harness/journal.js';
import { deriveState, loadContext } from '../../src/core/harness/state.js';
import { status } from '../../src/core/harness/status.js';
import { makeProject, passSetup, recordRun } from './project.js';

const cli = path.resolve(import.meta.dirname, '../../src/cli.js');
const rwa = (root: string, ...args: string[]) =>
  spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });

describe('journal', () => {
  it('a valid chain validates against journal@0', () => {
    const p = makeProject();
    passSetup(p.root);
    const v = validateArtifactFile(path.join(p.root, '.rewrite-anything/journal.jsonl'));
    assert.deepEqual(v.issues, []);
    assert.deepEqual(readJournal(p.root).problems, []);
    p.done();
  });

  it('a removed journal line gives journal-broken, and rwa status --verify exits 1', () => {
    const p = makeProject();
    passSetup(p.root);
    const f = path.join(p.root, '.rewrite-anything/journal.jsonl');
    const lines = fs.readFileSync(f, 'utf8').trim().split('\n');
    lines.splice(3, 1);
    fs.writeFileSync(f, `${lines.join('\n')}\n`);
    assert.ok(readJournal(p.root).problems.some((x) => x.startsWith('journal-broken')));
    const r = rwa(p.root, 'status', '--verify');
    assert.equal(r.status, 1);
    assert.match(r.stdout, /journal-broken/);
    assert.throws(() => appendEvent(p.root, 'gate-passed', { gate: 'G2' }), /journal is broken/);
    p.done();
  });

  it('an edited line gives journal-broken', () => {
    const p = makeProject();
    passSetup(p.root);
    const f = path.join(p.root, '.rewrite-anything/journal.jsonl');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('"by_person":true', '"by_person":false'));
    assert.ok(readJournal(p.root).problems.some((x) => /was edited/.test(x)));
    p.done();
  });
});

describe('derived state', () => {
  it('walks the setup phases from the journal', () => {
    const p = makeProject();
    assert.equal(deriveState(loadContext(p.root)).phase, 'discover');
    passSetup(p.root);
    const s = deriveState(loadContext(p.root));
    assert.equal(s.phase, 'port');
    assert.deepEqual(
      Object.entries(s.units).map(([k, u]) => [k, u.state]),
      [
        ['a', 'todo'],
        ['b', 'todo'],
      ],
    );
    p.done();
  });

  it('editing plan.json after approval reopens the plan phase', () => {
    const p = makeProject();
    passSetup(p.root);
    const f = path.join(p.root, '.rewrite-anything/plan.json');
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('"src/b.ts"', '"src/b2.ts"'));
    const s = deriveState(loadContext(p.root));
    assert.equal(s.phase, 'plan');
    assert.equal(s.gates.G7, false);
    p.done();
  });

  it('a hand-edited state.json is rebuilt', () => {
    const p = makeProject();
    passSetup(p.root);
    recordRun(p.root, 'a', 'fail', '0001');
    status(loadContext(p.root));
    const f = path.join(p.root, '.rewrite-anything/state.json');
    const st = JSON.parse(fs.readFileSync(f, 'utf8'));
    assert.equal(st.units.a.state, 'failing');
    st.units.a.state = 'passed';
    fs.writeFileSync(f, JSON.stringify(st));
    const r = status(loadContext(p.root), { verify: true });
    assert.ok(r.verify.some((x) => x.startsWith('state-edited')));
    assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).units.a.state, 'failing');
    p.done();
  });

  it('changing a shared file turns passed units stale; changing a unit file only that unit', () => {
    const p = makeProject();
    passSetup(p.root);
    recordRun(p.root, 'a', 'pass', '0001');
    recordRun(p.root, 'b', 'pass', '0002');
    let s = deriveState(loadContext(p.root));
    assert.equal(s.units.a.state, 'passed');
    assert.equal(s.phase, 'signoff');
    p.write('new/src/b.ts', 'export const b = 3;\n');
    s = deriveState(loadContext(p.root));
    assert.equal(s.units.a.state, 'passed');
    assert.deepEqual(s.units.b.stale_because, ['port-changed']);
    p.write('new/src/app.ts', 'export const app = 1;\n');
    s = deriveState(loadContext(p.root));
    assert.equal(s.units.a.state, 'stale');
    assert.deepEqual(s.units.a.stale_because, ['shared-changed']);
    assert.equal(s.phase, 'prove');
    p.done();
  });

  it('changing an original file gives original-changed', () => {
    const p = makeProject();
    passSetup(p.root);
    recordRun(p.root, 'a', 'pass', '0001');
    p.write('old/routes/a.js', 'module.exports = 42;\n');
    const s = deriveState(loadContext(p.root));
    assert.ok(s.problems.some((x) => x.startsWith('original-changed')));
    assert.ok(s.units.a.stale_because?.includes('original-changed'));
    p.done();
  });

  it('changing the judge config gives judge-config-changed; rig keys do not count', () => {
    const p = makeProject();
    passSetup(p.root);
    const cfg = path.join(p.root, 'rewrite-anything.api.json');
    const c = JSON.parse(fs.readFileSync(cfg, 'utf8'));
    c.old.baseUrl = 'http://127.0.0.1:9';
    fs.writeFileSync(cfg, JSON.stringify(c));
    assert.deepEqual(deriveState(loadContext(p.root)).problems, []);
    c.waivers = [{ id: 'x', reason: 'because' }];
    fs.writeFileSync(cfg, JSON.stringify(c));
    assert.ok(deriveState(loadContext(p.root)).problems.some((x) => x.startsWith('judge-config-changed')));
    p.done();
  });

  it('failing runs count attempts; the budget blocks the unit; PASS after FAIL with no change is flaky', () => {
    const p = makeProject();
    passSetup(p.root);
    for (let i = 1; i <= 20; i++) recordRun(p.root, 'b', 'fail', String(i).padStart(4, '0'));
    let s = deriveState(loadContext(p.root));
    assert.equal(s.units.b.state, 'blocked');
    assert.match(s.units.b.reason ?? '', /attempt budget/);
    recordRun(p.root, 'a', 'fail', '0100');
    recordRun(p.root, 'a', 'pass', '0101');
    s = deriveState(loadContext(p.root));
    assert.equal(s.units.a.state, 'flaky');
    p.done();
  });

  it('PASS after FAIL is not flaky when the fix was in another unit', () => {
    const p = makeProject();
    passSetup(p.root);
    // b reads what a writes: b fails because of a's bug, the fix is in a's file, b's own file never changes
    recordRun(p.root, 'a', 'fail', '0001');
    recordRun(p.root, 'b', 'fail', '0002');
    p.write('new/src/a.ts', 'export const a = "fixed";\n');
    recordRun(p.root, 'a', 'pass', '0003');
    recordRun(p.root, 'b', 'pass', '0004');
    const s = deriveState(loadContext(p.root));
    assert.equal(s.units.b.state, 'passed');
    assert.equal(s.phase, 'signoff');
    p.done();
  });

  it('a pass after a failed run offers the failed run as a local rule, once', () => {
    const p = makeProject();
    passSetup(p.root);
    recordRun(p.root, 'b', 'fail', '0001', { first_finding: 'F-0001: GET /b: value differs' });
    recordRun(p.root, 'b', 'pass', '0002');
    recordRun(p.root, 'b', 'pass', '0003');
    const ctx = loadContext(p.root);
    const hint = localRuleHint(ctx, 'b', '0002') ?? '';
    assert.match(hint, /failed in run 0001 \(F-0001\)/);
    assert.match(hint, /rwa rules add --run 0001 --id b\.01/);
    assert.equal(localRuleHint(ctx, 'b', '0001'), undefined);
    assert.equal(localRuleHint(ctx, 'b', '0003'), undefined);
    p.done();
  });

  it('a pass that used a pending waiver is waiting', () => {
    const p = makeProject();
    passSetup(p.root);
    appendEvent(p.root, 'waiver-proposed', { id: 'w1', unit: 'a', reason: 'clock on screen' });
    recordRun(p.root, 'a', 'pass', '0001', { waivers_used: ['w1'] });
    let s = deriveState(loadContext(p.root));
    assert.equal(s.units.a.state, 'waiting');
    assert.equal(s.waivers.pending, 1);
    appendEvent(p.root, 'waiver-approved', { id: 'w1', by_person: true });
    s = deriveState(loadContext(p.root));
    assert.equal(s.units.a.state, 'passed');
    p.done();
  });

  it('rwa validate records artifact-accepted once per digest in a started migration', () => {
    const p = makeProject();
    appendEvent(p.root, 'migration-started', { approvals: 'human' });
    const plan = path.join(p.root, '.rewrite-anything/plan.json');
    assert.equal(rwa(p.root, 'validate', plan).status, 0);
    assert.equal(rwa(p.root, 'validate', plan).status, 0);
    const acc = readJournal(p.root).events.filter((e) => e.type === 'artifact-accepted');
    assert.equal(acc.length, 1);
    assert.equal(deriveState(loadContext(p.root)).gates.G4, true);
    p.done();
  });
});
