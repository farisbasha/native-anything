import fs from 'node:fs';
import path from 'node:path';

import { appendEvent } from './journal.js';
import { harnessFile } from './layout.js';
import { HarnessError } from './loop.js';
import type { ModeRunner } from './prove.js';
import { itemsOf } from './prove.js';
import { currentJudge, loadContext, setupGates } from './state.js';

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
  for (const x of gates)
    if (x.ok && !g[x.gate]) appendEvent(root, 'gate-passed', { gate: x.gate, detail: x.detail }, { by });
  if (gates.every((x) => x.ok)) {
    const lock = writeLock(root, cfg);
    appendEvent(root, 'judge-locked', { fingerprint: lock.fingerprint, config: lock.config }, { by });
    gates.push({ gate: 'G6', ok: true, detail: `judge config locked (${lock.config})` });
  } else
    gates.push({
      gate: 'G6',
      ok: false,
      detail: 'not locked: fix the gates above and run rwa judge lock again',
    });
  return gates;
}
