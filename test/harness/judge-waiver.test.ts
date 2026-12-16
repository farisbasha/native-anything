import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { readJournal } from '../../src/core/harness/journal.js';
import { relockJudge, syncAllowedJudgeChange, writeLock } from '../../src/core/harness/judge.js';
import { diffJudge, needsRelock } from '../../src/core/harness/judge-change.js';
import { loadPlan } from '../../src/core/harness/plan.js';
import { itemsOf, unassignedItems } from '../../src/core/harness/prove.js';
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
    normalise: { body: { floatTolerance: 0.01 } },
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
  // Driven by the real keys of the three config types: API (rewrite-anything.api.json), app
  // (rewrite-anything.config.json thresholds) and web (the flow's states).
  const kinds = (a: object, b: object) =>
    diffJudge(a as Record<string, unknown>, b as Record<string, unknown>).map((c) => c.kind);
  const api = {
    corpus: [{ kind: 'requests', requests: [{ id: 'a', method: 'GET', path: '/a' }] }],
    normalise: { headers: ['date'], body: { floatTolerance: 1e-9, timestamps: true } },
    probes: { enabled: true, maxPerRequest: 12 },
    noiseRuns: 1,
  };
  const app = {
    screens: [{ name: 'home', route: '/' }],
    thresholds: { inkMatch: 98.5, framePt: 2, maxClusterPx: 150, closeInkMatch: 96.5, closeFrameShare: 0.8 },
    web: { pixelBudget: { maxDiffPx: 40 } },
  };
  const web = { states: [{ id: 'home', url: '/' }] };
  const set = <T extends object>(o: T, fn: (x: T) => void): T => {
    const c = structuredClone(o);
    fn(c);
    return c;
  };

  it('API: a request or a corpus source added needs nothing; removing, editing or narrowing probes needs a relock', () => {
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => x.corpus[0].requests.push({ id: 'b', method: 'GET', path: '/b' })),
      ),
      ['added'],
    );
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => x.corpus.push({ kind: 'requests', requests: [] })),
      ),
      ['added'],
    );
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => {
          x.corpus[0].requests = [];
        }),
      ),
      ['removed'],
    );
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => {
          x.corpus[0].requests[0].path = '/a?x=1';
        }),
      ),
      ['edited'],
    );
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => {
          x.normalise.body.floatTolerance = 1e-12;
        }),
      ),
      ['tightened'],
    );
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => {
          x.normalise.body.floatTolerance = 0.5;
        }),
      ),
      ['loosened'],
    );
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => x.normalise.headers.push('etag')),
      ),
      ['masked'],
    );
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => {
          x.normalise.body.timestamps = false;
        }),
      ),
      ['masked'],
    );
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => {
          x.probes.maxPerRequest = 2;
        }),
      ),
      ['edited'],
    );
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => Object.assign(x.probes, { kinds: ['auth-missing'] })),
      ),
      ['edited'],
    );
    assert.deepEqual(
      kinds(
        api,
        set(api, (x) => {
          x.noiseRuns = 5;
        }),
      ),
      ['edited'],
    );
    assert.deepEqual(kinds(api, { ...api, waivers: [{ id: 'x', reason: 'r' }] }), ['masked']);
    // excuse ancestry: growing a list inside an ignore block is a mask, not an added check
    assert.deepEqual(
      kinds({ ...api, ignore: { requests: ['a'] } }, { ...api, ignore: { requests: ['a', 'b'] } }),
      ['masked'],
    );
  });

  it('app: thresholds by their real direction; a screen added needs nothing; a mask needs a relock', () => {
    assert.deepEqual(
      kinds(
        app,
        set(app, (x) => {
          x.thresholds.inkMatch = 99;
        }),
      ),
      ['tightened'],
    );
    assert.deepEqual(
      kinds(
        app,
        set(app, (x) => {
          x.thresholds.inkMatch = 95;
        }),
      ),
      ['loosened'],
    );
    assert.deepEqual(
      kinds(
        app,
        set(app, (x) => {
          x.thresholds.closeFrameShare = 0.5;
        }),
      ),
      ['loosened'],
    );
    assert.deepEqual(
      kinds(
        app,
        set(app, (x) => {
          x.thresholds.framePt = 1;
        }),
      ),
      ['tightened'],
    );
    assert.deepEqual(
      kinds(
        app,
        set(app, (x) => {
          x.thresholds.maxClusterPx = 400;
        }),
      ),
      ['loosened'],
    );
    assert.deepEqual(
      kinds(
        app,
        set(app, (x) => {
          x.web.pixelBudget.maxDiffPx = 400;
        }),
      ),
      ['loosened'],
    );
    assert.deepEqual(
      kinds(
        app,
        set(app, (x) => x.screens.push({ name: 'list', route: '/list' })),
      ),
      ['added'],
    );
    assert.deepEqual(
      kinds(
        app,
        set(app, (x) => Object.assign(x.screens[0], { masks: [{ x: 0, y: 0, w: 10, h: 10 }] })),
      ),
      ['masked'],
    );
    assert.deepEqual(kinds(app, { ...app, flats: ['#ffffff'] }), ['masked']);
    assert.deepEqual(kinds(app, { ...app, comparator: 'loose' }), ['edited']);
  });

  it('web: a state added needs nothing, a state removed needs a relock', () => {
    assert.deepEqual(
      kinds(
        web,
        set(web, (x) => x.states.push({ id: 'list', url: '/list' })),
      ),
      ['added'],
    );
    assert.deepEqual(kinds(web, { states: [] }), ['removed']);
    assert.equal(
      needsRelock(
        diffJudge(
          web,
          set(web, (x) => x.states.push({ id: 'b', url: '/b' })),
        ),
      ),
      false,
    );
    assert.equal(needsRelock(diffJudge(web, { states: [] })), true);
  });

  it('editing a threshold makes rwa prove exit 1 with judge-config-changed', () => {
    const p = locked();
    p.edit((x) => {
      x.normalise.body.floatTolerance = 0.5;
    });
    const r = rwa(p.root, 'prove', 'a');
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /judge-config-changed/);
    assert.match(r.stderr, /loosened/);
    p.done();
  });

  it('relock: needs a person and a reason, is shown by status, and makes passed units stale', async () => {
    const p = locked();
    recordRun(p.root, 'a', 'pass', '0001');
    assert.equal(deriveState(loadContext(p.root)).units.a.state, 'passed');
    p.edit((x) => {
      x.corpus[0].requests = [];
    });
    assert.ok(problems(loadContext(p.root)).some((x) => x.startsWith('judge-config-changed')));
    await assert.rejects(
      () => relockJudge(p.root, 'the list endpoint is gone in v2 on purpose', agent),
      /needs-a-person/,
    );
    await assert.rejects(() => relockJudge(p.root, 'todo', person), /reason-needed/);
    const r = await relockJudge(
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
      x.normalise.body.floatTolerance = 0.001;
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
    recordRun(p.root, 'a', 'pass', '0002', { waivers_used: [w.id] });
    assert.equal(deriveState(loadContext(p.root)).units.a.state, 'waiting');
    rejectWaiver(p.root, w.id, person);
    assert.deepEqual(activeWaivers(p.root), []);
    // the pass leaned on the rejected waiver: prove again, do not wait for an approval that cannot come
    const a = deriveState(loadContext(p.root)).units.a;
    assert.equal(a.state, 'stale');
    assert.match(a.stale_because?.join() ?? '', /waiver-rejected: W-001/);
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

describe('every judged item belongs to a unit', () => {
  it('a corpus item no unit proves is reported; a probe belongs to the unit of its source request', () => {
    const p = makeProject();
    const plan = loadPlan(p.root);
    assert.ok(plan);
    const items = [
      { id: 'a/list', status: 'pass' as const },
      { id: 'probe/a-list/auth-missing', status: 'fail' as const, of: 'a/list' },
      { id: 'admin/delete', status: 'fail' as const },
    ];
    assert.deepEqual(unassignedItems(plan, items), ['admin/delete']);
    assert.deepEqual(
      itemsOf('api', plan.units[0], items).map((i) => i.id),
      ['a/list', 'probe/a-list/auth-missing'],
    );
    p.done();
  });
});
