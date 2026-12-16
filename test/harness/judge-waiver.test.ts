import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { readJournal } from '../../src/core/harness/journal.js';
import { relockJudge, syncAllowedJudgeChange, writeLock } from '../../src/core/harness/judge.js';
import { diffJudge, needsRelock } from '../../src/core/harness/judge-change.js';
import { signoff } from '../../src/core/harness/signoff.js';
import { deriveState, loadContext, problems } from '../../src/core/harness/state.js';
import {
  activeWaivers,
  applyWaivers,
  approveWaiver,
  proposeWaiver,
  rejectWaiver,
} from '../../src/core/harness/waiver-flow.js';
import { makeProject, passSetup, recordRun } from './project.js';

const cli = path.resolve(import.meta.dirname, '../../src/cli.js');
const rwa = (root: string, ...args: string[]) =>
  spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });
const person = { by: 'alex', interactive: true };
const agent = { by: 'agent', interactive: false };

/** A project past scaffold whose judge.lock holds the parsed view (as rwa judge lock writes it). */
function locked() {
  const p = makeProject();
  const cfg = path.join(p.root, 'rewrite-anything.api.json');
  const c = {
    old: { baseUrl: 'http://127.0.0.1:1' },
    new: { baseUrl: 'http://127.0.0.1:2' },
    corpus: [{ kind: 'requests', requests: [{ id: 'a/list', method: 'GET', path: '/a' }] }],
    compare: { numberTolerance: 0.01 },
  };
  fs.writeFileSync(cfg, JSON.stringify(c));
  passSetup(p.root);
  writeLock(p.root, cfg);
  const edit = (fn: (x: typeof c & Record<string, unknown>) => void) => {
    const x = JSON.parse(fs.readFileSync(cfg, 'utf8'));
    fn(x);
    fs.writeFileSync(cfg, JSON.stringify(x));
  };
  return { ...p, cfg, edit };
}

describe('judge config changes (design 1.4)', () => {
  it('classifies added, tightened, loosened, removed and masked', () => {
    const base = { corpus: [{ id: 'a' }], compare: { numberTolerance: 0.01, minRuns: 3 } };
    const kinds = (b: object) => diffJudge(base, b as Record<string, unknown>).map((c) => c.kind);
    assert.deepEqual(kinds({ ...base, corpus: [{ id: 'a' }, { id: 'b' }] }), ['added']);
    assert.deepEqual(kinds({ ...base, corpus: [] }), ['removed']);
    assert.deepEqual(kinds({ ...base, compare: { numberTolerance: 0.001, minRuns: 3 } }), ['tightened']);
    assert.deepEqual(kinds({ ...base, compare: { numberTolerance: 0.1, minRuns: 3 } }), ['loosened']);
    assert.deepEqual(kinds({ ...base, compare: { numberTolerance: 0.01, minRuns: 1 } }), ['loosened']);
    assert.deepEqual(kinds({ ...base, waivers: [{ id: 'x', reason: 'r' }] }), ['masked']);
    assert.deepEqual(kinds({ ...base, comparator: 'loose' }), ['edited']);
    // unknown or ambiguous keys are never assumed harmless
    const probes = { probes: { enabled: true, maxPerRequest: 12 } };
    assert.ok(needsRelock(diffJudge(probes, { probes: { enabled: true, maxPerRequest: 2 } })));
    assert.ok(needsRelock(diffJudge(probes, { probes: { ...probes.probes, kinds: ['auth-missing'] } })));
    assert.ok(
      needsRelock(
        diffJudge({ ...base, corpus: [{ id: 'a' }] }, { ...base, corpus: [{ id: 'a', status: 200 }] }),
      ),
    );
    assert.equal(needsRelock(diffJudge(base, { ...base, corpus: [{ id: 'a' }, { id: 'b' }] })), false);
    assert.equal(needsRelock(diffJudge(base, { ...base, corpus: [] })), true);
  });

  it('editing a threshold makes rwa prove exit 1 with judge-config-changed', () => {
    const p = locked();
    p.edit((x) => {
      x.compare.numberTolerance = 0.5;
    });
    const r = rwa(p.root, 'prove', 'a');
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /judge-config-changed/);
    assert.match(r.stderr, /loosened/);
    p.done();
  });

  it('relock: needs a person and a reason, is shown by status, and makes passed units stale', () => {
    const p = locked();
    recordRun(p.root, 'a', 'pass', '0001');
    assert.equal(deriveState(loadContext(p.root)).units.a.state, 'passed');
    p.edit((x) => {
      x.corpus[0].requests = [];
    });
    assert.ok(problems(loadContext(p.root)).some((x) => x.startsWith('judge-config-changed')));
    assert.throws(
      () => relockJudge(p.root, 'the list endpoint is gone in v2 on purpose', agent),
      /needs-a-person/,
    );
    assert.throws(() => relockJudge(p.root, 'todo', person), /reason-needed/);
    const r = relockJudge(
      p.root,
      'the list endpoint is retired: the owner removed it from the product',
      person,
    );
    assert.match(r.changes, /removed/);
    const s = deriveState(loadContext(p.root));
    assert.deepEqual(s.problems, []);
    assert.equal(s.relocks?.length, 1);
    assert.equal(s.relocks?.[0].by, 'alex');
    assert.equal(s.units.a.state, 'stale');
    assert.ok(s.units.a.stale_because?.includes('judge-config-changed'));
    const st = rwa(p.root, 'status', '--json');
    assert.equal(JSON.parse(st.stdout).relocks[0].reason.slice(0, 22), 'the list endpoint is r');
    p.done();
  });

  it('an added request needs no relock: the lock moves and the event is logged', () => {
    const p = locked();
    recordRun(p.root, 'a', 'pass', '0001');
    p.edit((x) => {
      x.corpus[0].requests.push({ id: 'a/one', method: 'GET', path: '/a/1' });
      x.compare.numberTolerance = 0.001;
    });
    assert.deepEqual(problems(loadContext(p.root)), []);
    const changes = syncAllowedJudgeChange(p.root, 'agent');
    assert.match(changes ?? '', /added/);
    assert.match(changes ?? '', /tightened/);
    assert.ok(readJournal(p.root).events.some((e) => e.type === 'judge-lock-updated'));
    assert.equal(deriveState(loadContext(p.root)).units.a.state, 'stale');
    assert.equal(syncAllowedJudgeChange(p.root, 'agent'), undefined);
    p.done();
  });
});

describe('waiver flow (design 4.2)', () => {
  function failed() {
    const p = locked();
    fs.mkdirSync(path.join(p.root, '.rewrite-anything/proofs'), { recursive: true });
    fs.writeFileSync(
      path.join(p.root, '.rewrite-anything/proofs/0001.json'),
      JSON.stringify({
        unit: 'a',
        findings: [{ id: 'F-1', item: 'a/list', severity: 'low', summary: 'header date: OLD x, NEW y' }],
      }),
    );
    recordRun(p.root, 'a', 'fail', '0001', { first_finding: 'F-1: header date' });
    return p;
  }

  it('a pending waiver does not count: the unit is waiting until a person approves', () => {
    const p = failed();
    assert.throws(
      () => proposeWaiver(p.root, { unit: 'a', finding: 'F-1', reason: 'todo' }, 'agent'),
      /reason-needed/,
    );
    assert.throws(
      () => proposeWaiver(p.root, { unit: 'a', finding: 'F-9', reason: 'x'.repeat(30) }, 'agent'),
      /unknown-finding/,
    );
    const w = proposeWaiver(
      p.root,
      {
        unit: 'a',
        finding: 'F-1',
        reason: 'the Date header is set by the proxy in production, not by the app',
      },
      'agent',
    );
    assert.equal(w.id, 'W-001');
    const marked = applyWaivers(
      [{ id: 'F-7', item: 'a/list', severity: 'low', summary: 'header date: OLD x, NEW y' }],
      activeWaivers(p.root),
    );
    assert.equal(marked[0].waiver, 'W-001');
    recordRun(p.root, 'a', 'pass', '0002', { waivers_used: ['W-001'] });
    let s = deriveState(loadContext(p.root));
    assert.equal(s.units.a.state, 'waiting');
    assert.equal(s.waivers.pending, 1);
    assert.throws(() => approveWaiver(p.root, 'W-001', agent), /needs-a-person/);
    approveWaiver(p.root, 'W-001', person);
    s = deriveState(loadContext(p.root));
    assert.equal(s.units.a.state, 'passed');
    assert.equal(s.waivers.approved, 1);
    const audit = rwa(p.root, 'waivers', 'audit', '--json');
    assert.equal(audit.status, 0, audit.stderr);
    assert.deepEqual(
      JSON.parse(audit.stdout).harness.map((h: { id: string; decided: string }) => [h.id, h.decided]),
      [['W-001', 'alex']],
    );
    p.done();
  });

  it('a rejected waiver excuses nothing; auto approvals are recorded as not a person', () => {
    const p = failed();
    const w = proposeWaiver(
      p.root,
      {
        unit: 'a',
        finding: 'F-1',
        reason: 'the Date header is set by the proxy in production, not by the app',
      },
      'agent',
    );
    rejectWaiver(p.root, w.id, person);
    assert.deepEqual(activeWaivers(p.root), []);
    const list = rwa(p.root, 'waiver', 'list');
    assert.match(list.stdout, /rejected by alex/);
    p.done();
  });

  it('signoff refuses while a waiver is pending (G21), before running anything', async () => {
    const p = failed();
    proposeWaiver(
      p.root,
      {
        unit: 'a',
        finding: 'F-1',
        reason: 'the Date header is set by the proxy in production, not by the app',
      },
      'agent',
    );
    p.write('new/src/a.ts', 'export const a = 2;\n');
    recordRun(p.root, 'a', 'pass', '0002');
    recordRun(p.root, 'b', 'pass', '0003');
    p.write(
      '.rewrite-anything/COVERAGE.md',
      `${'The proof covers both endpoints on a seeded database. '.repeat(3)}\n`,
    );
    const r = await signoff(p.root, async () => {
      throw new Error('signoff ran the proof before its cheap gates');
    });
    assert.equal(r.ok, false);
    const g21 = r.gates.find((g) => g.gate === 'G21');
    assert.equal(g21?.ok, false);
    assert.match(g21?.detail ?? '', /W-001/);
    p.done();
  });
});
