import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { appendEvent, readJournal } from '../../src/core/harness/journal.js';
import { lockJudge, relockJudge, writeLock } from '../../src/core/harness/judge.js';
import { nextStep } from '../../src/core/harness/next.js';
import type { ModeRunner } from '../../src/core/harness/prove.js';
import { deriveState, loadContext, problems } from '../../src/core/harness/state.js';
import { makeProject, passSetup } from './project.js';

const agent = { by: 'agent', interactive: false };
const person = { by: 'alex', interactive: true };

const okRunner: ModeRunner = async () => ({
  items: [
    { id: 'a/list', status: 'pass' },
    { id: 'b/list', status: 'pass' },
  ],
  findings: [],
  fresh: true,
  rig: { seed: { ok: true, detail: 'same seed' }, noise: { ok: true, detail: 'noise 0' } },
});
const downRunner: ModeRunner = async () => ({
  items: [],
  findings: [],
  fresh: false,
  error: 'the port did not start',
});

/** A locked project whose plan then changes (a unit gets another title), is validated and approved again. */
function planChanged(approve = true) {
  const p = makeProject();
  const cfg = path.join(p.root, 'rewrite-anything.api.json');
  fs.writeFileSync(
    cfg,
    JSON.stringify({
      old: { baseUrl: 'http://127.0.0.1:1' },
      new: { baseUrl: 'http://127.0.0.1:2' },
      corpus: [{ kind: 'requests', requests: [{ id: 'a/list', method: 'GET', path: '/a' }] }],
    }),
  );
  passSetup(p.root);
  // `rwa judge lock` wrote the lock after the plan was approved: the loop is clean
  writeLock(p.root, cfg);
  assert.equal(deriveState(loadContext(p.root)).gates.G6, true);
  const planFile = path.join(p.root, '.rewrite-anything/plan.json');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
  plan.units[1].title = 'Second endpoint group, now with a title';
  fs.writeFileSync(planFile, JSON.stringify(plan));
  const accept = () => {
    const ctx = loadContext(p.root);
    appendEvent(p.root, 'artifact-accepted', { artifact: 'plan', digest: ctx.digests.plan });
    if (approve)
      appendEvent(p.root, 'plan-approved', { digest: ctx.digests.plan, by_person: true }, { by: 'alex' });
  };
  return { ...p, cfg, accept };
}

describe('a plan change after the judge lock (lane C finding 1)', () => {
  it('walks the loop: plan phase, then relock (not scaffold), then the unit loop', async () => {
    const p = planChanged();
    // 1. the changed plan is not validated yet: the plan phase comes first
    let ctx = loadContext(p.root);
    assert.equal(nextStep(ctx).phase, 'plan');
    p.accept();
    // 2. validated and approved: the old lock is for the old plan. Not "scaffold the port", not a dead end
    ctx = loadContext(p.root);
    const s = deriveState(ctx);
    assert.equal(s.phase, 'scaffold');
    assert.equal(s.gates.G6, false);
    const n = nextStep(ctx);
    assert.match(n.action, /rwa judge relock --reason/);
    assert.match(n.check.command, /^rwa judge relock --reason/);
    assert.doesNotMatch(n.action, /Create the empty port/);
    // `rwa judge lock` points at relock instead of saying already-locked
    await assert.rejects(
      () => lockJudge(p.root, okRunner, 'agent'),
      /plan-changed-after-lock.*rwa judge relock/,
    );
    // 3. the relock needs a real reason
    await assert.rejects(() => relockJudge(p.root, 'x', agent, okRunner), /reason-needed/);
    // 4. it accepts the changed plan without a person (the plan approval was one), re-proves the rig and logs it
    const r = await relockJudge(
      p.root,
      'the plan gives unit b a title; units and proof are unchanged',
      agent,
      okRunner,
    );
    assert.equal(r.by_person, false);
    assert.deepEqual(r.gates.map((g) => g.gate).sort(), ['G10', 'G5', 'G8', 'G9']);
    const ev = readJournal(p.root).events.filter((e) => e.type === 'judge-relocked');
    assert.equal(ev.length, 1);
    assert.equal(ev[0].data.kind, 'plan-changed');
    assert.equal(ev[0].data.plan, loadContext(p.root).digests.plan);
    // 5. the loop moves on: unit loop, no problems, the relock is on the board data
    ctx = loadContext(p.root);
    const after = deriveState(ctx);
    assert.equal(after.gates.G6, true);
    assert.deepEqual(problems(ctx), []);
    assert.equal(after.relocks?.length, 1);
    assert.equal(after.phase, 'port');
    assert.match(nextStep(ctx).action, /Port unit a/);
    // 6. and a second relock has nothing to do
    await assert.rejects(
      () => relockJudge(p.root, 'nothing changed since the last relock', agent, okRunner),
      /nothing-to-relock/,
    );
    p.done();
  });

  it('a failing rig does not relock; the gates stay open and next still says relock', async () => {
    const p = planChanged();
    p.accept();
    await assert.rejects(
      () =>
        relockJudge(
          p.root,
          'the plan gives unit b a title; units and proof are unchanged',
          agent,
          downRunner,
        ),
      /rig-failed.*G8/,
    );
    const ctx = loadContext(p.root);
    assert.equal(deriveState(ctx).gates.G6, false);
    assert.match(nextStep(ctx).action, /rwa judge relock/);
    assert.equal(readJournal(p.root).events.filter((e) => e.type === 'judge-relocked').length, 0);
    p.done();
  });

  it('an unapproved plan change is not relockable yet', async () => {
    const p = planChanged(false);
    p.accept();
    await assert.rejects(
      () =>
        relockJudge(p.root, 'the plan gives unit b a title; units and proof are unchanged', agent, okRunner),
      /setup-not-done.*G7/,
    );
    p.done();
  });

  it('a plan change that also loosens the judge config still needs a person', async () => {
    const p = planChanged();
    p.accept();
    const c = JSON.parse(fs.readFileSync(p.cfg, 'utf8'));
    c.corpus[0].requests = [];
    fs.writeFileSync(p.cfg, JSON.stringify(c));
    await assert.rejects(
      () =>
        relockJudge(
          p.root,
          'unit b is retitled and the list request was removed on purpose',
          agent,
          okRunner,
        ),
      /needs-a-person/,
    );
    const r = await relockJudge(
      p.root,
      'unit b is retitled and the list request was removed on purpose',
      person,
      okRunner,
    );
    assert.equal(r.by_person, true);
    assert.equal(r.stale, true);
    p.done();
  });

  it('with the plan unchanged, lock stays already-locked and relock says nothing-to-relock', async () => {
    const p = makeProject();
    passSetup(p.root);
    await assert.rejects(() => lockJudge(p.root, okRunner, 'agent'), /already-locked/);
    await assert.rejects(
      () => relockJudge(p.root, 'trying a relock with nothing changed', agent, okRunner),
      /nothing-to-relock/,
    );
    p.done();
  });
});
