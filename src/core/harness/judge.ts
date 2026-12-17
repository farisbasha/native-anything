import fs from 'node:fs';
import path from 'node:path';

import { justificationProblem } from '../waivers/audit.js';
import { appendEvent } from './journal.js';
import { describeChanges } from './judge-change.js';
import { harnessFile } from './layout.js';
import { type ApprovalWho, approver, HarnessError } from './loop.js';
import type { ModeRunner } from './prove.js';
import { itemsOf, unassignedItems, writePortBaseline } from './prove.js';
import {
  type Context,
  currentJudge,
  judgeChange,
  loadContext,
  lockedJudge,
  planChangedSinceLock,
  setupGates,
} from './state.js';

export interface LockFile {
  schema: 'rewrite-anything/judge-lock@0';
  config: string;
  fingerprint: string;
  /** The judge-relevant values, so a later change can be classified (tightened, loosened, added). */
  view: Record<string, unknown>;
  locked_at: string;
}

export function readLock(root: string): LockFile | undefined {
  const f = harnessFile(root, 'judgeLock');
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as LockFile) : undefined;
}

export function writeLock(root: string, configFile: string): LockFile {
  const j = currentJudge(configFile);
  if (!j) throw new HarnessError('no-judge-config', `${configFile} does not exist or is not JSON`);
  const lock: LockFile = {
    schema: 'rewrite-anything/judge-lock@0',
    config: path.relative(root, configFile),
    fingerprint: j.fingerprint,
    view: j.view,
    locked_at: new Date().toISOString(),
  };
  fs.writeFileSync(harnessFile(root, 'judgeLock'), `${JSON.stringify(lock, null, 2)}\n`);
  return lock;
}

export interface RigGate {
  gate: string;
  ok: boolean;
  detail: string;
}

/**
 * `rwa judge lock` (end of scaffold): runs the comparison once over every unit with rig checks: both sides start
 * (G8), the same seed reaches both (G9), the first unit is captured on both sides (G10), the original compared with
 * itself (G5); when all hold, writes judge.lock (G6). Every met gate is a journal event.
 */
export async function lockJudge(root: string, runner: ModeRunner, by?: string): Promise<RigGate[]> {
  const ctx = loadContext(root);
  if (!ctx.events.length)
    throw new HarnessError('no-migration', 'no migration here; start one with: rwa start');
  if (ctx.journalProblems.length) throw new HarnessError('journal-broken', ctx.journalProblems[0]);
  const g = setupGates(ctx);
  const before = ['G1', 'G2', 'G3', 'G4', 'G7'].filter((x) => !g[x]);
  if (before.length)
    throw new HarnessError('setup-not-done', `gates ${before.join(', ')} are open (run rwa next)`);
  if (planChangedSinceLock(ctx))
    throw new HarnessError(
      'plan-changed-after-lock',
      'the plan changed after the judge was locked; prove the rig again for the new plan with: rwa judge relock --reason "<what changed in the plan>"',
    );
  if (g.G6)
    throw new HarnessError(
      'already-locked',
      'the judge is locked; a change needs rwa judge relock --reason "..."',
    );
  const plan = ctx.plan;
  const cfg = ctx.judgeConfigFile;
  if (!plan || !cfg || !fs.existsSync(cfg))
    throw new HarnessError(
      'no-judge-config',
      `write the judge config first (${cfg ? path.relative(root, cfg) : 'plan.config'})`,
    );
  const gates = await runRig(root, ctx, runner, by);
  if (gates.every((x) => x.ok)) {
    const lock = writeLock(root, cfg);
    writePortBaseline(root, plan);
    appendEvent(
      root,
      'judge-locked',
      { fingerprint: lock.fingerprint, config: lock.config, plan: ctx.digests.plan },
      { by },
    );
    gates.push({ gate: 'G6', ok: true, detail: `judge config locked (${lock.config})` });
  } else
    gates.push({
      gate: 'G6',
      ok: false,
      detail: 'not locked: fix the gates above and run rwa judge lock again',
    });
  return gates;
}

/**
 * The rig checks shared by `rwa judge lock` and a plan-change relock: both sides start (G8), the same seed reaches
 * both (G9), the first unit is captured on both sides (G10), the original against itself (G5). Every newly met gate
 * is a journal event.
 */
async function runRig(root: string, ctx: Context, runner: ModeRunner, by?: string): Promise<RigGate[]> {
  const g = setupGates(ctx);
  const plan = ctx.plan as NonNullable<Context['plan']>;
  const cfg = ctx.judgeConfigFile as string;
  const runDir = path.join(root, '.rewrite-anything', 'proofs', 'rig');
  fs.mkdirSync(runDir, { recursive: true });
  let out: Awaited<ReturnType<ModeRunner>>;
  try {
    out = await runner({ root, plan, units: plan.units, configFile: cfg, runDir, waivers: [], rig: true });
  } catch (e) {
    out = { items: [], findings: [], fresh: false, error: (e as Error).message };
  }
  const first = plan.units[0];
  const captured = itemsOf(plan.mode, first, out.items);
  const orphans = out.error ? [] : unassignedItems(plan, out.items);
  const gates: RigGate[] = [
    { gate: 'G8', ok: !out.error, detail: out.error ?? 'both sides built, started and answered' },
    { gate: 'G9', ok: !out.error && !!out.rig?.seed.ok, detail: out.rig?.seed.detail ?? 'not checked' },
    {
      gate: 'G10',
      ok: !out.error && captured.length > 0,
      detail: captured.length
        ? `${first.id}: ${captured.length} item(s) captured on both sides`
        : `${first.id}: no item matched its proof`,
    },
    { gate: 'G5', ok: !out.error && !!out.rig?.noise.ok, detail: out.rig?.noise.detail ?? 'not checked' },
  ];
  // every judged item must belong to a unit, or a difference there would never block anything
  if (orphans.length) {
    const g10 = gates.find((x) => x.gate === 'G10') as RigGate;
    g10.ok = false;
    g10.detail = `no unit's proof covers ${orphans.length} item(s): ${orphans.slice(0, 5).join(', ')}${orphans.length > 5 ? ', ...' : ''}; add them to a unit's proof.items (or remove them from the corpus) in plan.json`;
  }
  for (const x of gates)
    if (x.ok && !g[x.gate]) appendEvent(root, 'gate-passed', { gate: x.gate, detail: x.detail }, { by });
  return gates;
}

/**
 * A judge-config change of an allowed kind (a request, screen or state added; a tolerance tightened) needs no
 * relock: `rwa prove` calls this first, which moves the lock and logs `judge-lock-updated`. Passed units become
 * stale (they were proved against the old judge). Returns the changes, or undefined when nothing was updated.
 */
export function syncAllowedJudgeChange(root: string, by?: string): string | undefined {
  const ctx = loadContext(root);
  const jc = judgeChange(ctx);
  if (!jc || jc.relock || !ctx.judgeConfigFile || ctx.journalProblems.length) return undefined;
  const from = lockedJudge(ctx);
  const lock = writeLock(root, ctx.judgeConfigFile);
  const changes = describeChanges(jc.changes);
  appendEvent(root, 'judge-lock-updated', { from, fingerprint: lock.fingerprint, changes }, { by });
  return changes;
}

/**
 * `rwa judge relock --reason "..."`: two cases, both logged as `judge-relocked`.
 *
 * 1. The judge config changed in a way that is not an allowed kind (removed or edited items, a loosened threshold, a
 *    mask outside the waiver flow, another comparator). A decision like a plan approval: with approvals `human` only
 *    a person in a terminal. Every passed unit becomes stale.
 * 2. The plan changed after the lock (the new plan is validated and approved, the config is as locked). Nothing was
 *    loosened, so no person is needed beyond the plan approval; the rig (G8, G9, G10, G5) is proved again for the
 *    new plan with `runner`, and the lock is renewed for it. A plan change that also changes the config in a way of
 *    case 1 needs the person too.
 *
 * The event is printed on the board and in the hand-over.
 */
export async function relockJudge(
  root: string,
  reason: string,
  who: ApprovalWho,
  runner?: ModeRunner,
): Promise<{ changes: string; by_person: boolean; fingerprint: string; gates: RigGate[]; stale: boolean }> {
  const ctx = loadContext(root);
  if (!ctx.events.length)
    throw new HarnessError('no-migration', 'no migration here; start one with: rwa start');
  if (ctx.journalProblems.length) throw new HarnessError('journal-broken', ctx.journalProblems[0]);
  if (!lockedJudge(ctx))
    throw new HarnessError('not-locked', 'the judge is not locked yet; run rwa judge lock (end of scaffold)');
  const cfg = ctx.judgeConfigFile;
  if (!cfg || !fs.existsSync(cfg))
    throw new HarnessError('no-judge-config', 'the judge config file is missing');
  const why = justificationProblem(reason);
  if (why || reason.trim().length < 12)
    throw new HarnessError(
      'reason-needed',
      `${why ?? 'the reason is too short'}: say what changed (in the judge config or the plan) and why it is right`,
    );
  const jc = judgeChange(ctx);
  const planChanged = planChangedSinceLock(ctx);
  if (!jc && !planChanged)
    throw new HarnessError(
      'nothing-to-relock',
      'the judge config matches judge.lock and the plan is the one it was locked for; nothing changed',
    );
  const g = setupGates(ctx);
  const open = ['G1', 'G2', 'G3', 'G4', 'G7'].filter((x) => !g[x]);
  if (planChanged && open.length)
    throw new HarnessError(
      'setup-not-done',
      `the plan changed; gates ${open.join(', ')} are open (run rwa next: validate the plan, then it is approved)`,
    );
  // a config change that loosens something is a person's decision; a plan change on its own is not
  const a = jc?.relock || !planChanged ? approver(ctx, who) : { by: who.by, by_person: false };
  let gates: RigGate[] = [];
  const parts: string[] = [];
  if (planChanged) {
    if (!runner)
      throw new HarnessError(
        'no-runner',
        'a plan change needs the rig run again; use the rwa judge relock command',
      );
    gates = await runRig(root, ctx, runner, a.by);
    const failed = gates.filter((x) => !x.ok);
    if (failed.length)
      throw new HarnessError(
        'rig-failed',
        `not relocked: ${failed.map((x) => `${x.gate} ${x.detail}`).join('; ')}; fix it and run rwa judge relock again`,
      );
    parts.push('plan changed after the lock: rig proved again for the new plan');
  }
  if (jc) parts.push(describeChanges(jc.changes));
  const lock = writeLock(root, cfg);
  const changes = parts.join('; ');
  appendEvent(
    root,
    'judge-relocked',
    {
      fingerprint: lock.fingerprint,
      reason: reason.trim(),
      by_person: a.by_person,
      changes,
      plan: ctx.digests.plan,
      ...(planChanged ? { kind: 'plan-changed' } : {}),
    },
    { by: a.by },
  );
  return { changes, by_person: a.by_person, fingerprint: lock.fingerprint, gates, stale: !!jc };
}
