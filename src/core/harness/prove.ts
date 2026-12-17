import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { hashFiles, listFiles } from './fingerprint.js';
import { appendEvent, sha256 } from './journal.js';
import { syncAllowedJudgeChange } from './judge.js';
import { harnessDir, proofsDir } from './layout.js';
import { type Mode, type Plan, type PlanUnit, sharedGlobs, unitGlobs } from './plan.js';
import { matchesAny } from './routes.js';
import { pinnedRules } from './rule-sources.js';
import { type Context, loadContext, portFingerprint, problems, type RunData, setupGates } from './state.js';
import { activeWaivers, applyWaivers } from './waiver-flow.js';

/** One corpus item, screen or state as the mode's comparison judged it. */
export interface ItemResult {
  id: string;
  status: 'pass' | 'fail';
  /** A generated item (an API probe) belongs to the unit of the item it was made from. */
  of?: string;
}

export interface ProveFinding {
  id: string;
  item: string;
  severity: string;
  summary: string;
  hint?: string;
  waiver?: string;
}

/** What a mode runner returns: every item it judged, the findings, and the waivers that excused some. */
export interface ModeOutcome {
  items: ItemResult[];
  findings: ProveFinding[];
  /** Both sides were captured in this run (gate G15). */
  fresh: boolean;
  report?: string;
  /** Rig failure (a side did not start, a capture failed): the run is an error, not a verdict. */
  error?: string;
  /** Rig facts for `rwa judge lock` (gates G9 and G5), when the runner was asked for them. */
  rig?: { seed: { ok: boolean; detail: string }; noise: { ok: boolean; detail: string } };
  /** Held-out probes (`rwa signoff`, API mode): scores on the visible corpus and on probes the agent never saw. */
  heldout?: {
    seed: string;
    probes: number;
    visible: number;
    held_out: number;
    failing: string[];
    note?: string;
  };
}

export interface RunnerArgs {
  root: string;
  plan: Plan;
  units: PlanUnit[];
  configFile: string;
  /** Folder for this run's report files. */
  runDir: string;
  /** Waivers from the harness flow (`rwa waiver propose`) to apply on top of the config. */
  waivers: { id: string; [k: string]: unknown }[];
  /** `rwa judge lock`: also report the seed and noise-floor facts. */
  rig?: boolean;
  /** `rwa signoff`: also replay held-out probes chosen by this seed (API mode; other modes ignore it). */
  heldout?: { seed: string };
}

/** A mode runner: api, app or web. Lives in src/commands (core never imports modes). */
export type ModeRunner = (a: RunnerArgs) => Promise<ModeOutcome>;

/** Which items prove a unit: corpus ids (api), screens (app), states (web); default the unit id. */
export function unitSelector(mode: Mode, u: PlanUnit): string[] {
  if (mode === 'api') return u.proof.items ?? [`${u.id}/*`, u.id];
  if (mode === 'app') return u.proof.screens ?? [u.id];
  return u.proof.states ?? [u.id];
}

export const itemsOf = (mode: Mode, u: PlanUnit, items: ItemResult[]) =>
  items.filter(
    (i) => matchesAny(i.id, unitSelector(mode, u)) || (!!i.of && matchesAny(i.of, unitSelector(mode, u))),
  );

/**
 * Items the comparison judged that no unit of the plan owns. A difference there would pass unseen, so `rwa judge
 * lock` and `rwa signoff` refuse them: each must be in some unit's proof, or out of the corpus.
 */
export function unassignedItems(plan: Plan, items: ItemResult[]): string[] {
  return items.filter((i) => !plan.units.some((u) => itemsOf(plan.mode, u, [i]).length)).map((i) => i.id);
}

/** Why `rwa prove` refuses to run now (gates G13, G14, setup), or [] when it may. */
export function proveRefusals(ctx: Context): string[] {
  const out: string[] = [];
  const g = setupGates(ctx);
  const open = Object.entries(g)
    .filter(([, ok]) => !ok)
    .map(([id]) => id);
  if (open.length) out.push(`setup-not-done: gates ${open.join(', ')} are open (run rwa next)`);
  for (const p of problems(ctx))
    if (/^(journal-broken|original-changed|judge-config-changed)/.test(p)) out.push(p);
  return out;
}

function nextRunId(root: string): string {
  const d = proofsDir(root);
  fs.mkdirSync(d, { recursive: true });
  const n = fs
    .readdirSync(d)
    .map((f) => Number.parseInt(f, 10))
    .filter((x) => Number.isFinite(x));
  return String((n.length ? Math.max(...n) : 0) + 1).padStart(4, '0');
}

export const claimFile = (root: string, unit: string) =>
  path.join(harnessDir(root), 'claims', `${unit}.json`);

/** The port's files with content hashes, taken when a unit is claimed (for out-of-scope changes). */
export function snapshotPort(root: string, plan: Plan): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of listFiles(root, plan.port.dir))
    out[f] = crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(root, f)))
      .digest('hex');
  return out;
}

const baselineFile = (root: string) => path.join(harnessDir(root), 'claims', '.port-baseline.json');

/** The port's files when the judge was locked: what an unclaimed unit's changes are compared with. */
export function writePortBaseline(root: string, plan: Plan): void {
  const f = baselineFile(root);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ files: snapshotPort(root, plan) }));
}

/**
 * Port files changed outside the unit's scope. With a claim (several agents): changed since the claim and outside the
 * unit's port_paths and the shared paths. Without one (a single agent works on many units at once): changed since the
 * judge lock and outside every unit's port_paths and the shared paths.
 */
export function outOfScopeChanges(root: string, plan: Plan, u: PlanUnit): string[] {
  const claimed = claimFile(root, u.id);
  const f = fs.existsSync(claimed) ? claimed : baselineFile(root);
  if (!fs.existsSync(f)) return [];
  const before = (JSON.parse(fs.readFileSync(f, 'utf8')) as { files: Record<string, string> }).files;
  const now = snapshotPort(root, plan);
  const changed = [...new Set([...Object.keys(before), ...Object.keys(now)])].filter(
    (k) => before[k] !== now[k],
  );
  const units = f === claimed ? [u] : plan.units;
  const allowed = [...units.flatMap((x) => unitGlobs(plan, x)), ...sharedGlobs(plan)];
  return changed.filter((k) => !matchesAny(k, allowed)).sort();
}

export interface UnitVerdict {
  unit: string;
  run: string;
  verdict: 'pass' | 'fail' | 'error';
  items: ItemResult[];
  findings: ProveFinding[];
  out_of_scope_changes: string[];
  reason?: string;
}

/**
 * `rwa prove <unit>...`: refuses when a gate says so, runs the mode's comparison once (both sides fresh), then writes
 * one prove record per unit and appends `run-recorded` with the record's digest and the fingerprints.
 */
export async function proveUnits(
  root: string,
  unitIds: string[],
  runner: ModeRunner,
  opts: {
    by?: string;
    waivers?: RunnerArgs['waivers'];
    heldout?: RunnerArgs['heldout'];
    /** `rwa signoff`: the gate that asked for this run, recorded with it. */
    purpose?: string;
  } = {},
): Promise<{
  refused: string[];
  verdicts: UnitVerdict[];
  lockUpdated?: string;
  heldout?: ModeOutcome['heldout'];
  /** Judged items no unit owns (see unassignedItems). */
  unassigned?: string[];
}> {
  // an allowed judge-config change (added items, a tightened tolerance) moves the lock first; others refuse below
  const lockUpdated = syncAllowedJudgeChange(root, opts.by);
  const ctx = loadContext(root);
  const plan = ctx.plan;
  if (!plan) return { refused: ['no-plan: .rewrite-anything/plan.json is missing'], verdicts: [] };
  const refused = proveRefusals(ctx);
  const units = unitIds.map((id) => plan.units.find((u) => u.id === id));
  const missing = unitIds.filter((_, i) => !units[i]);
  if (missing.length) refused.push(`unknown-unit: ${missing.join(', ')} not in plan.json`);
  if (refused.length) return { refused, verdicts: [], lockUpdated };
  const list = units as PlanUnit[];
  const firstRun = nextRunId(root);
  const runDir = path.join(proofsDir(root), firstRun);
  fs.mkdirSync(runDir, { recursive: true });
  let outcome: ModeOutcome;
  try {
    outcome = await runner({
      root,
      plan,
      units: list,
      configFile: ctx.judgeConfigFile as string,
      runDir,
      waivers: opts.waivers ?? [],
      heldout: opts.heldout,
    });
  } catch (e) {
    outcome = { items: [], findings: [], fresh: false, error: (e as Error).message };
  }
  // harness waivers (rwa waiver propose): a pending or approved waiver excuses its finding; an item whose every
  // finding is excused passes, and the unit is `waiting` until a person approves the pending ones
  const hw = activeWaivers(root);
  if (hw.length) {
    outcome.findings = applyWaivers(outcome.findings, hw);
    outcome.items = outcome.items.map((it) => {
      const fs_ = outcome.findings.filter((f) => f.item === it.id);
      return it.status === 'fail' && fs_.length && fs_.every((f) => f.waiver)
        ? { ...it, status: 'pass' }
        : it;
    });
  }
  // which rules produced this run (design 2.5): the pinned digest
  const rulesDigest = pinnedRules(ctx)?.digest;
  // fingerprints after the run: what was judged
  const after = loadContext(root);
  const verdicts: UnitVerdict[] = [];
  for (const [i, u] of list.entries()) {
    const run = i === 0 ? firstRun : nextRunId(root);
    const items = itemsOf(plan.mode, u, outcome.items);
    const ids = new Set(items.map((x) => x.id));
    const findings = outcome.findings.filter((f) => ids.has(f.item));
    let verdict: UnitVerdict['verdict'];
    let reason: string | undefined;
    if (outcome.error) {
      verdict = 'error';
      reason = outcome.error;
    } else if (items.length === 0) {
      verdict = 'error';
      reason = `no item matches the unit's proof (${unitSelector(plan.mode, u).join(', ')})`;
    } else verdict = items.every((x) => x.status === 'pass') ? 'pass' : 'fail';
    const oos = outOfScopeChanges(root, plan, u);
    const fingerprints = {
      original: after.now.original as string,
      judge: after.now.judge as string,
      unit: after.now.units[u.id],
      shared: after.now.shared as string,
      port: portFingerprint(after.now),
    };
    const used = [...new Set(findings.map((f) => f.waiver).filter((w): w is string => !!w))];
    const record = {
      schema: 'rewrite-anything/proof@0',
      run,
      unit: u.id,
      at: new Date().toISOString(),
      mode: plan.mode,
      verdict,
      ...(reason ? { reason } : {}),
      fresh: outcome.fresh,
      items,
      findings: findings.slice(0, 50),
      waivers_used: used,
      out_of_scope_changes: oos,
      fingerprints,
      report: outcome.report ? path.relative(root, outcome.report) : undefined,
      report_digest:
        outcome.report && fs.existsSync(outcome.report) ? sha256(fs.readFileSync(outcome.report)) : undefined,
    };
    const text = `${JSON.stringify(record, null, 2)}\n`;
    fs.writeFileSync(path.join(proofsDir(root), `${run}.json`), text);
    const first = findings.find((f) => !f.waiver);
    const data: RunData = {
      run,
      unit: u.id,
      verdict,
      fresh: outcome.fresh,
      fingerprints,
      findings: findings.filter((f) => !f.waiver).length,
      first_finding: first ? `${first.id}: ${first.summary}` : reason,
      waivers_used: used,
      record_digest: sha256(text),
      out_of_scope_changes: oos,
      ...(rulesDigest ? { rules_digest: rulesDigest } : {}),
      ...(opts.purpose ? { purpose: opts.purpose } : {}),
    };
    appendEvent(root, 'run-recorded', data as unknown as Record<string, unknown>, { by: opts.by });
    verdicts.push({ unit: u.id, run, verdict, items, findings, out_of_scope_changes: oos, reason });
  }
  return {
    refused: [],
    verdicts,
    lockUpdated,
    heldout: outcome.heldout,
    unassigned: unassignedItems(plan, outcome.items),
  };
}

export { hashFiles };
