import fs from 'node:fs';
import path from 'node:path';

import { justificationProblem } from '../waivers/audit.js';
import { appendEvent } from './journal.js';
import { proofsDir } from './layout.js';
import { type ApprovalWho, approver, HarnessError } from './loop.js';
import type { ProveFinding } from './prove.js';
import { loadContext, unitStatus, type WaiverInfo, waivers } from './state.js';

/**
 * The waiver flow of a migration (HARNESS-DESIGN 4.2): the agent proposes, a person decides. A pending waiver
 * excuses its finding in the next runs, but the unit is `waiting`, not passed, until it is approved. Waivers live in
 * the journal, never in the judge config, so they do not touch the lock.
 */

interface ProofRecord {
  unit: string;
  findings: ProveFinding[];
}

function lastRecord(root: string, run: string): ProofRecord {
  const f = path.join(proofsDir(root), `${run}.json`);
  if (!fs.existsSync(f)) throw new HarnessError('record-missing', `prove record ${run} is not on disk`);
  return JSON.parse(fs.readFileSync(f, 'utf8')) as ProofRecord;
}

/** `rwa waiver propose --unit <u> --finding <id> --reason "..." [--match <text>]`. Returns the new waiver id. */
export function proposeWaiver(
  root: string,
  o: { unit: string; finding: string; reason: string; match?: string },
  by: string,
): WaiverInfo {
  const ctx = loadContext(root);
  if (!ctx.events.length)
    throw new HarnessError('no-migration', 'no migration here; start one with: rwa start');
  if (ctx.journalProblems.length) throw new HarnessError('journal-broken', ctx.journalProblems[0]);
  if (!ctx.plan?.units.some((u) => u.id === o.unit))
    throw new HarnessError('unknown-unit', `"${o.unit}" is not a unit in plan.json`);
  const s = unitStatus(ctx, o.unit);
  if (!s.last_run)
    throw new HarnessError('no-run', `"${o.unit}" has no run yet; run rwa prove ${o.unit} first`);
  const rec = lastRecord(root, s.last_run);
  const f = rec.findings.find((x) => x.id === o.finding);
  if (!f)
    throw new HarnessError(
      'unknown-finding',
      `run ${s.last_run} of "${o.unit}" has no finding ${o.finding} (it has: ${rec.findings.map((x) => x.id).join(', ') || 'none'})`,
    );
  const bad = justificationProblem(o.reason);
  if (bad) throw new HarnessError('reason-needed', `${bad}: say why this difference is acceptable to a user`);
  if (o.match !== undefined && !f.summary.includes(o.match))
    throw new HarnessError(
      'match-not-in-finding',
      `--match "${o.match}" is not in the finding: ${f.summary}`,
    );
  const existing = waivers(ctx);
  const id = `W-${String(existing.size + 1).padStart(3, '0')}`;
  const data = {
    id,
    unit: o.unit,
    finding: f.id,
    item: f.item,
    summary: f.summary,
    ...(o.match !== undefined ? { match: o.match } : {}),
    reason: o.reason.trim(),
    run: s.last_run,
  };
  appendEvent(root, 'waiver-proposed', data, { by });
  return { ...data, status: 'pending', proposed_by: by };
}

function decide(
  root: string,
  id: string,
  who: ApprovalWho,
  approve: boolean,
): { by: string; by_person: boolean } {
  const ctx = loadContext(root);
  if (!ctx.events.length)
    throw new HarnessError('no-migration', 'no migration here; start one with: rwa start');
  if (ctx.journalProblems.length) throw new HarnessError('journal-broken', ctx.journalProblems[0]);
  const w = waivers(ctx).get(id);
  if (!w) throw new HarnessError('unknown-waiver', `no waiver ${id} (rwa waiver list)`);
  if (w.status !== 'pending') throw new HarnessError('not-pending', `${id} is already ${w.status}`);
  const a = approver(ctx, who);
  appendEvent(
    root,
    approve ? 'waiver-approved' : 'waiver-rejected',
    { id, by_person: a.by_person },
    { by: a.by },
  );
  return a;
}

/** `rwa waiver approve <id>`: with approvals `human` only a person in a terminal; `auto` is recorded as such. */
export const approveWaiver = (root: string, id: string, who: ApprovalWho) => decide(root, id, who, true);
export const rejectWaiver = (root: string, id: string, who: ApprovalWho) => decide(root, id, who, false);

/** Waivers that excuse findings in a run: pending and approved ones (a rejected waiver excuses nothing). */
export function activeWaivers(root: string): WaiverInfo[] {
  return [...waivers(loadContext(root)).values()].filter((w) => w.status !== 'rejected');
}

/** Marks findings a harness waiver covers (same item, and the same summary or the waiver's `match` text). */
export function applyWaivers(findings: ProveFinding[], list: WaiverInfo[]): ProveFinding[] {
  return findings.map((f) => {
    if (f.waiver) return f;
    const w = list.find(
      (x) =>
        x.item === f.item && (x.match !== undefined ? f.summary.includes(x.match) : f.summary === x.summary),
    );
    return w ? { ...f, waiver: w.id } : f;
  });
}
