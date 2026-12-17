import fs from 'node:fs';
import path from 'node:path';

import { readDiscoveryDirs } from './discovery.js';
import {
  filesMatching,
  hashFiles,
  judgeFingerprint,
  judgeView,
  listFiles,
  originalFingerprint,
} from './fingerprint.js';
import { type JournalEvent, lastOf, readJournal, sha256 } from './journal.js';
import { describeChanges, diffJudge, type JudgeChange, needsRelock } from './judge-change.js';
import { FILES, HARNESS_DIR, harnessFile, readJson } from './layout.js';
import { loadPhases, type PhaseId, type PhaseTable, phase } from './phases.js';
import { DEFAULT_CONFIG, loadPlan, type Plan, sharedGlobs, unitGlobs } from './plan.js';

export type UnitState =
  'todo' | 'porting' | 'proving' | 'failing' | 'passed' | 'stale' | 'blocked' | 'waiting' | 'flaky';

export interface UnitStatus {
  state: UnitState;
  attempts: number;
  last_run: string | null;
  claim: { owner: string; expires: string } | null;
  reason?: string;
  stale_because?: string[];
}

export interface Fingerprints {
  original?: string;
  judge?: string;
  shared?: string;
}

/** The data `run-recorded` events carry (written by `rwa prove`). */
export interface RunData {
  run: string;
  unit: string;
  verdict: 'pass' | 'fail' | 'error';
  fresh: boolean;
  /** `port`: every unit's files and the shared ones together (missing in runs recorded before it existed). */
  fingerprints: { original: string; judge: string; unit: string; shared: string; port?: string };
  findings?: number;
  first_finding?: string;
  waivers_used?: string[];
  record_digest?: string;
  rules_digest?: string;
  out_of_scope_changes?: string[];
  /** Why the run was made when not by `rwa prove` itself (e.g. `G19` for the sign-off re-run). */
  purpose?: string;
}

export interface State {
  schema: 'rewrite-anything/state@0';
  phase: PhaseId | 'done';
  approvals?: 'human' | 'auto';
  rules: { harness?: string; pack?: string; digest?: string } | null;
  fingerprints: Fingerprints;
  gates: Record<string, boolean>;
  units: Record<string, UnitStatus>;
  waivers: { pending: number; approved: number };
  /** Every `rwa judge relock`: when, who, why (printed on the board and in the hand-over). */
  relocks?: { at: string; by?: string; by_person: boolean; reason: string; changes: string }[];
  problems: string[];
  journal_head: string | null;
}

/** Everything a derivation needs, read once. */
export interface Context {
  root: string;
  table: PhaseTable;
  events: JournalEvent[];
  journalProblems: string[];
  head: string | null;
  plan?: Plan;
  /** Current fingerprints of the files on disk. */
  now: { original?: string; judge?: string; shared?: string; units: Record<string, string> };
  judgeConfigFile?: string;
  judgeView?: Record<string, unknown>;
  digests: { discovery?: string; plan?: string };
  clock: Date;
}

/** One fingerprint over every file the plan owns in the port: a unit's items can change because another unit did. */
export function portFingerprint(now: Context['now']): string {
  return sha256(JSON.stringify([now.shared ?? '', ...Object.entries(now.units).sort()]));
}

const fileDigest = (f: string) => (fs.existsSync(f) ? sha256(fs.readFileSync(f)) : undefined);

export function judgeConfigPath(root: string, plan?: Plan): string | undefined {
  if (!plan) return undefined;
  return path.join(root, plan.config ?? DEFAULT_CONFIG[plan.mode]);
}

/** Current judge view and fingerprint of a config file (undefined when it does not exist or does not parse). */
export function currentJudge(
  file: string | undefined,
): { view: Record<string, unknown>; fingerprint: string } | undefined {
  if (!file || !fs.existsSync(file)) return undefined;
  try {
    const raw = readJson(file) as Record<string, unknown>;
    // rewrite-anything.config.json may hold the API config in an `api` section
    const cfg =
      file.endsWith('.config.json') && raw.api && typeof raw.api === 'object'
        ? (raw.api as Record<string, unknown>)
        : raw;
    const view = judgeView(cfg, path.dirname(file));
    return { view, fingerprint: judgeFingerprint(view) };
  } catch {
    return undefined;
  }
}

export function originalDirs(root: string, plan?: Plan): string[] {
  return plan?.original?.dirs ?? readDiscoveryDirs(root);
}

export function loadContext(root: string, clock = new Date()): Context {
  const j = readJournal(root);
  const plan = (() => {
    try {
      return loadPlan(root);
    } catch {
      return undefined;
    }
  })();
  const dirs = originalDirs(root, plan);
  const units: Record<string, string> = {};
  let shared: string | undefined;
  if (plan) {
    const portFiles = listFiles(root, plan.port.dir);
    const pick = (globs: string[]) => filesMatching(root, plan.port.dir, globs, portFiles);
    shared = hashFiles(root, pick(sharedGlobs(plan)));
    for (const u of plan.units) units[u.id] = hashFiles(root, pick(unitGlobs(plan, u)));
  }
  const judgeFile = judgeConfigPath(root, plan);
  const judge = currentJudge(judgeFile);
  return {
    root,
    table: loadPhases(),
    events: j.events,
    journalProblems: j.problems,
    head: j.head,
    plan,
    now: {
      original: dirs.length ? originalFingerprint(root, dirs) : undefined,
      judge: judge?.fingerprint,
      shared,
      units,
    },
    judgeConfigFile: judgeFile,
    judgeView: judge?.view,
    digests: {
      discovery: fileDigest(harnessFile(root, 'discovery')),
      plan: fileDigest(harnessFile(root, 'plan')),
    },
    clock,
  };
}

const gatePassed = (ctx: Context, id: string, after = 0) =>
  ctx.events.some((e) => e.seq > after && e.type === 'gate-passed' && e.data.gate === id);

const LOCK_EVENTS = new Set(['judge-locked', 'judge-relocked', 'judge-lock-updated']);

/** The judge fingerprint the lock holds (last judge-locked, judge-relocked or judge-lock-updated event), if any. */
export function lockedJudge(ctx: Context): string | undefined {
  const e = lastOf(ctx.events, (x) => LOCK_EVENTS.has(x.type));
  return e?.data.fingerprint as string | undefined;
}

/**
 * True when a judge lock exists but the current plan was approved after it: the plan changed after `rwa judge lock`.
 * Then the rig (G8, G9, G10, G5) must be proved again for the new plan, which `rwa judge relock --reason "..."` does.
 */
export function planChangedSinceLock(ctx: Context): boolean {
  const lock = lastOf(ctx.events, (x) => LOCK_EVENTS.has(x.type));
  if (!lock) return false;
  const approved = lastOf(
    ctx.events,
    (e) => e.type === 'plan-approved' && e.data.digest === ctx.digests.plan,
  );
  if (!approved) return true;
  // the lock event after the current plan's approval, or one that names this plan, is for this plan
  return lock.seq < approved.seq && lock.data.plan !== ctx.digests.plan;
}

/**
 * How the judge config changed since the lock, or undefined when it did not (or there is no lock). `relock` is true
 * when a change is not of an allowed kind (judge-change.ts); then `rwa prove` refuses until `rwa judge relock`.
 */
export function judgeChange(ctx: Context): { changes: JudgeChange[]; relock: boolean } | undefined {
  const lock = lockedJudge(ctx);
  if (!lock || !ctx.now.judge || ctx.now.judge === lock) return undefined;
  const f = harnessFile(ctx.root, 'judgeLock');
  let view: Record<string, unknown> | undefined;
  try {
    view = (readJson(f) as { view?: Record<string, unknown> }).view;
  } catch {
    view = undefined;
  }
  if (!view || !ctx.judgeView) return { changes: [{ path: '', kind: 'edited' }], relock: true };
  const changes = diffJudge(view, ctx.judgeView);
  if (!changes.length) return { changes: [{ path: '', kind: 'edited' }], relock: true };
  return { changes, relock: needsRelock(changes) };
}

/** The reference original fingerprint (recorded at gate G3). */
export function recordedOriginal(ctx: Context): string | undefined {
  return lastOf(ctx.events, (e) => e.type === 'gate-passed' && e.data.gate === 'G3')?.data.original as
    | string
    | undefined;
}

/** Gates of the three setup phases, from the journal and the files on disk. */
export function setupGates(ctx: Context): Record<string, boolean> {
  const accepted = (artifact: string, digest?: string) =>
    !!digest &&
    ctx.events.some(
      (e) => e.type === 'artifact-accepted' && e.data.artifact === artifact && e.data.digest === digest,
    );
  const approved = lastOf(
    ctx.events,
    (e) => e.type === 'plan-approved' && e.data.digest === ctx.digests.plan,
  );
  const approvedAt = approved?.seq ?? Number.POSITIVE_INFINITY;
  const g: Record<string, boolean> = {
    G1: accepted('discovery', ctx.digests.discovery),
    G2: gatePassed(ctx, 'G2'),
    G3: !!recordedOriginal(ctx),
    G4: accepted('plan', ctx.digests.plan),
    G7: !!approved,
  };
  for (const id of ['G8', 'G9', 'G10', 'G5']) g[id] = gatePassed(ctx, id, approvedAt);
  // the lock holds for the approved plan: a lock written before the current plan was approved is out of date
  g.G6 =
    !!lockedJudge(ctx) && fs.existsSync(harnessFile(ctx.root, 'judgeLock')) && !planChangedSinceLock(ctx);
  return g;
}

export interface WaiverInfo {
  id: string;
  unit?: string;
  /** The finding it was proposed for, and what a later finding must match: the same item and summary (or `match`). */
  finding?: string;
  item?: string;
  summary?: string;
  match?: string;
  status: 'pending' | 'approved' | 'rejected';
  proposed_by?: string;
  by?: string;
  by_person?: boolean;
  reason?: string;
}

export function waivers(ctx: Context): Map<string, WaiverInfo> {
  const m = new Map<string, WaiverInfo>();
  for (const e of ctx.events) {
    const id = e.data.id as string;
    if (e.type === 'waiver-proposed')
      m.set(id, {
        id,
        unit: e.data.unit as string | undefined,
        finding: e.data.finding as string | undefined,
        item: e.data.item as string | undefined,
        summary: e.data.summary as string | undefined,
        match: e.data.match as string | undefined,
        status: 'pending',
        proposed_by: e.by,
        reason: e.data.reason as string,
      });
    else if (e.type === 'waiver-approved' && m.has(id))
      Object.assign(m.get(id) as WaiverInfo, {
        status: 'approved',
        by: e.by,
        by_person: e.data.by_person !== false,
      });
    else if (e.type === 'waiver-rejected' && m.has(id))
      Object.assign(m.get(id) as WaiverInfo, { status: 'rejected', by: e.by });
  }
  return m;
}

/** One unit's state, from its events and the current fingerprints (HARNESS-DESIGN 1.3). */
export function unitStatus(ctx: Context, id: string): UnitStatus {
  const budget = ctx.table.attempt_budget;
  const mine = ctx.events.filter((e) => e.data.unit === id);
  const block = lastOf(mine, (e) => e.type === 'unit-blocked' || e.type === 'unit-unblocked');
  const claimEv = lastOf(mine, (e) => e.type === 'unit-claimed' || e.type === 'unit-released');
  // a claim ends when it expires, is released, or the unit passes or is blocked after it
  const ended = mine.some(
    (e) =>
      e.seq > (claimEv?.seq ?? 0) &&
      ((e.type === 'run-recorded' && e.data.verdict === 'pass') || e.type === 'unit-blocked'),
  );
  const claim =
    claimEv?.type === 'unit-claimed' && !ended && new Date(claimEv.data.expires as string) > ctx.clock
      ? { owner: claimEv.data.owner as string, expires: claimEv.data.expires as string }
      : null;
  const since = block?.type === 'unit-unblocked' ? block.seq : 0;
  const runs = mine
    .filter((e) => e.type === 'run-recorded')
    .map((e) => ({ seq: e.seq, ...(e.data as unknown as RunData) }));
  const attempts = runs.filter((r) => r.seq > since && r.verdict !== 'pass').length;
  const last = runs.at(-1);
  const base = { attempts, last_run: last?.run ?? null, claim };
  if (block?.type === 'unit-blocked')
    return { ...base, state: 'blocked', reason: block.data.reason as string };
  if (!last) return { ...base, state: claim ? 'porting' : 'todo' };
  if (last.verdict !== 'pass') {
    if (attempts >= budget)
      return {
        ...base,
        state: 'blocked',
        reason: `attempt budget used (${attempts} of ${budget} runs did not pass)`,
      };
    return { ...base, state: 'failing', reason: last.first_finding };
  }
  const fp = last.fingerprints;
  const stale: string[] = [];
  if (fp.judge !== lockedJudge(ctx)) stale.push('judge-config-changed');
  if (fp.original !== ctx.now.original) stale.push('original-changed');
  if (fp.unit !== ctx.now.units[id]) stale.push('port-changed');
  if (fp.shared !== ctx.now.shared) stale.push('shared-changed');
  if (!last.fresh) stale.push('not-fresh');
  if (stale.length) return { ...base, state: 'stale', stale_because: stale };
  const sameInputs = runs.filter(
    (r) =>
      r.verdict !== 'pass' &&
      r.fingerprints.unit === fp.unit &&
      r.fingerprints.shared === fp.shared &&
      // a fix in another unit (its writes are this unit's reads) is a change too, not noise
      r.fingerprints.port === fp.port &&
      r.fingerprints.judge === fp.judge &&
      r.fingerprints.original === fp.original &&
      // a waiver used by the pass and not by the failure is a change too (the waiver flow, not noise)
      [...(r.waivers_used ?? [])].sort().join() === [...(last.waivers_used ?? [])].sort().join(),
  );
  if (sameInputs.length)
    return {
      ...base,
      state: 'flaky',
      reason: `run ${sameInputs.at(-1)?.run} failed and run ${last.run} passed with no change to the port or the judge`,
    };
  const w = waivers(ctx);
  // only harness waivers wait for a person; waivers in the locked judge config were part of the lock
  const used = (last.waivers_used ?? []).filter((x) => w.has(x));
  const rejected = used.filter((x) => w.get(x)?.status === 'rejected');
  if (rejected.length)
    return { ...base, state: 'stale', stale_because: [`waiver-rejected: ${rejected.join(', ')}`] };
  const pending = used.filter((x) => w.get(x)?.status === 'pending');
  if (pending.length)
    return { ...base, state: 'waiting', reason: `waiting for waiver ${pending.join(', ')}` };
  return { ...base, state: 'passed' };
}

/** Problems that stop proving: a broken journal, a changed original, a judge config that no longer matches the lock. */
export function problems(ctx: Context): string[] {
  const out = [...ctx.journalProblems];
  const orig = recordedOriginal(ctx);
  if (orig && ctx.now.original && orig !== ctx.now.original)
    out.push('original-changed: the original differs from the fingerprint recorded at gate G3');
  const jc = judgeChange(ctx);
  if (jc?.relock)
    out.push(
      `judge-config-changed: ${path.relative(ctx.root, ctx.judgeConfigFile ?? '?')} no longer matches judge.lock (${describeChanges(jc.changes.filter((c) => c.kind !== 'added' && c.kind !== 'tightened'))}); undo it, or a person runs rwa judge relock --reason "..."`,
    );
  return out;
}

const LOOP_DONE: UnitState[] = ['passed', 'blocked'];

/** Derives state@0 from the journal and the files on disk. Never reads state.json. */
export function deriveState(ctx: Context): State {
  const gates = setupGates(ctx);
  const units: Record<string, UnitStatus> = {};
  for (const u of ctx.plan?.units ?? []) units[u.id] = unitStatus(ctx, u.id);
  const w = [...waivers(ctx).values()];
  const firstOpen = (ids: string[]) => ids.some((g) => !gates[g]);
  const t = ctx.table;
  let ph: State['phase'];
  if (firstOpen(phase(t, 'discover').gates.map((g) => g.id))) ph = 'discover';
  else if (firstOpen(phase(t, 'plan').gates.map((g) => g.id))) ph = 'plan';
  else if (firstOpen(phase(t, 'scaffold').gates.map((g) => g.id))) ph = 'scaffold';
  else {
    const pick = pickUnit(ctx, units);
    if (pick) ph = loopPhase(units[pick].state);
    else {
      const lastRun = lastOf(ctx.events, (e) => e.type === 'run-recorded' || e.type === 'signed-off');
      ph = lastRun?.type === 'signed-off' ? 'done' : 'signoff';
    }
  }
  const started = ctx.events.find((e) => e.type === 'migration-started');
  const pinned = lastOf(ctx.events, (e) => e.type === 'rules-pinned' || e.type === 'rules-upgraded');
  return {
    schema: 'rewrite-anything/state@0',
    phase: ph,
    approvals: (started?.data.approvals as 'human' | 'auto' | undefined) ?? 'human',
    rules: pinned ? (pinned.data.rules as State['rules']) : null,
    fingerprints: { original: ctx.now.original, judge: ctx.now.judge, shared: ctx.now.shared },
    gates,
    units,
    waivers: {
      pending: w.filter((x) => x.status === 'pending').length,
      approved: w.filter((x) => x.status === 'approved').length,
    },
    relocks: ctx.events
      .filter((e) => e.type === 'judge-relocked')
      .map((e) => ({
        at: e.at,
        by: e.by,
        by_person: e.data.by_person !== false,
        reason: e.data.reason as string,
        changes: (e.data.changes as string) ?? '',
      })),
    problems: problems(ctx),
    journal_head: ctx.head,
  };
}

export function loopPhase(s: UnitState): 'port' | 'prove' | 'fix' {
  if (s === 'failing' || s === 'flaky') return 'fix';
  if (s === 'stale' || s === 'proving' || s === 'waiting') return 'prove';
  return 'port';
}

/**
 * The unit to work on now (HARNESS-DESIGN 3.2): a claimed unit first, then a stale one, then a failing one, then the
 * next todo unit whose dependencies passed, in plan order. Undefined when every unit is passed or blocked.
 */
export function pickUnit(ctx: Context, units: Record<string, UnitStatus>, only?: string): string | undefined {
  const order = (ctx.plan?.units ?? []).filter((u) => !only || u.id === only);
  const open = order.filter((u) => !LOOP_DONE.includes(units[u.id].state));
  const by = (pred: (s: UnitStatus) => boolean) => open.find((u) => pred(units[u.id]))?.id;
  return (
    by((s) => !!s.claim) ??
    by((s) => s.state === 'stale' || s.state === 'waiting') ??
    by((s) => s.state === 'failing' || s.state === 'flaky') ??
    open.find((u) => (u.depends_on ?? []).every((d) => units[d]?.state === 'passed'))?.id ??
    open[0]?.id
  );
}

/** Writes state.json (a cache). Returns whether the old file differed from the derived state (a hand edit). */
export function writeState(root: string, state: State): { edited: boolean } {
  const f = harnessFile(root, 'state');
  const text = `${JSON.stringify(state, null, 2)}\n`;
  let edited = false;
  if (fs.existsSync(f)) {
    try {
      const old = readJson(f) as State;
      edited = old.journal_head === state.journal_head && JSON.stringify(old) !== JSON.stringify(state);
    } catch {
      edited = true;
    }
  }
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
  return { edited };
}

export { FILES, HARNESS_DIR };
