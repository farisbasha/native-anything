import fs from 'node:fs';
import path from 'node:path';

import { appendEvent, lastOf } from './journal.js';
import { harnessDir, harnessFile, hasMigration } from './layout.js';
import { claimFile, snapshotPort } from './prove.js';
import { currentPin, pinnedRules } from './rule-sources.js';
import { type Context, loadContext, unitStatus } from './state.js';

export class HarnessError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(`${code}: ${message}`);
  }
}

function need(ctx: Context) {
  if (!ctx.events.length)
    throw new HarnessError('no-migration', 'no migration here; start one with: rwa start');
  if (ctx.journalProblems.length)
    throw new HarnessError('journal-broken', `${ctx.journalProblems[0]} (restore journal.jsonl from git)`);
}

/**
 * `rwa start`: opens the journal (`migration-started`) and writes the detection report the agent starts discovery
 * from. Running it again in a started migration changes nothing.
 */
export function startMigration(
  root: string,
  opts: { to?: string; pack?: string; approvals?: 'human' | 'auto'; detect?: unknown; by?: string },
): { created: boolean } {
  if (hasMigration(root)) return { created: false };
  fs.mkdirSync(harnessDir(root), { recursive: true });
  if (opts.detect !== undefined)
    fs.writeFileSync(path.join(harnessDir(root), 'detect.json'), `${JSON.stringify(opts.detect, null, 2)}\n`);
  appendEvent(
    root,
    'migration-started',
    { approvals: opts.approvals ?? 'human', to: opts.to, pack: opts.pack },
    { by: opts.by },
  );
  return { created: true };
}

/** Gate G11: one owner per unit. A second claim by someone else while the first is live fails. */
export function claimUnit(root: string, unit: string, owner: string, now = new Date()): { expires: string } {
  const ctx = loadContext(root, now);
  need(ctx);
  if (!ctx.plan?.units.some((u) => u.id === unit))
    throw new HarnessError('unknown-unit', `"${unit}" is not a unit in plan.json`);
  const s = unitStatus(ctx, unit);
  if (s.claim && s.claim.owner !== owner)
    throw new HarnessError(
      'already-claimed',
      `"${unit}" is claimed by ${s.claim.owner} until ${s.claim.expires}; pick another unit (rwa next) or wait`,
    );
  if (s.state === 'blocked') throw new HarnessError('unit-blocked', `"${unit}" is blocked: ${s.reason}`);
  const mine = ctx.plan.units
    .map((u) => u.id)
    .filter((id) => {
      if (id === unit) return false;
      const o = unitStatus(ctx, id);
      // a claim on a unit that is passed or blocked is finished work, not work in progress
      return o.claim?.owner === owner && o.state !== 'passed' && o.state !== 'blocked';
    });
  if (mine.length)
    throw new HarnessError(
      'one-unit-per-claim',
      `${owner} already holds ${mine.join(', ')}; release it first (rwa release ${mine[0]})`,
    );
  const expires = new Date(now.getTime() + ctx.table.claim_minutes * 60_000).toISOString();
  const f = claimFile(root, unit);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  if (!s.claim) fs.writeFileSync(f, JSON.stringify({ unit, files: snapshotPort(root, ctx.plan) }));
  appendEvent(root, 'unit-claimed', { unit, owner, expires }, { by: owner });
  return { expires };
}

export function releaseUnit(root: string, unit: string, owner: string): void {
  const ctx = loadContext(root);
  need(ctx);
  const s = unitStatus(ctx, unit);
  if (!s.claim) throw new HarnessError('not-claimed', `"${unit}" is not claimed`);
  if (s.claim.owner !== owner)
    throw new HarnessError('not-yours', `"${unit}" is claimed by ${s.claim.owner}, not ${owner}`);
  appendEvent(root, 'unit-released', { unit }, { by: owner });
}

/** The honest exit (kernel K9): a blocked unit with a reason goes to the person. */
export function blockUnit(root: string, unit: string, reason: string, by: string): void {
  const ctx = loadContext(root);
  need(ctx);
  if (!ctx.plan?.units.some((u) => u.id === unit))
    throw new HarnessError('unknown-unit', `"${unit}" is not a unit in plan.json`);
  if (reason.trim().length < 12)
    throw new HarnessError('reason-too-short', 'say what fails and what you tried (at least 12 characters)');
  appendEvent(root, 'unit-blocked', { unit, reason: reason.trim() }, { by });
}

export function unblockUnit(root: string, unit: string, by: string): void {
  const ctx = loadContext(root);
  need(ctx);
  appendEvent(root, 'unit-unblocked', { unit }, { by });
}

export interface ApprovalWho {
  by: string;
  /** True when a person ran the command in a terminal (approvals: human). */
  interactive: boolean;
}

/** The approvals mode of the migration (human unless `rwa start --approvals auto`). */
export const approvalsMode = (ctx: Context): 'human' | 'auto' =>
  (ctx.events.find((e) => e.type === 'migration-started')?.data.approvals as 'auto' | undefined) ?? 'human';

/**
 * Checks who may approve: with `approvals: human` only a person in a terminal (stdin is a TTY); with `auto` anyone,
 * recorded as auto and printed as "not approved by a person".
 */
export function approver(ctx: Context, who: ApprovalWho): { by: string; by_person: boolean } {
  if (approvalsMode(ctx) === 'auto')
    return { by: who.interactive ? who.by : 'auto', by_person: who.interactive };
  if (!who.interactive)
    throw new HarnessError(
      'needs-a-person',
      'approvals are "human": a person runs this command in a terminal. Agents: ask the user to run it',
    );
  return { by: who.by, by_person: true };
}

/** Gate G7: the plan as it is now (its digest) is approved. Needs G4 first. */
export function approvePlan(root: string, who: ApprovalWho): { digest: string; by_person: boolean } {
  const ctx = loadContext(root);
  need(ctx);
  const digest = ctx.digests.plan;
  if (!digest) throw new HarnessError('no-plan', 'write .rewrite-anything/plan.json first');
  const ok = lastOf(ctx.events, (e) => e.type === 'artifact-accepted' && e.data.artifact === 'plan');
  if (ok?.data.digest !== digest)
    throw new HarnessError(
      'plan-not-validated',
      'run rwa validate .rewrite-anything/plan.json first (gate G4)',
    );
  const a = approver(ctx, who);
  const p = ctx.plan;
  appendEvent(
    root,
    'plan-approved',
    {
      digest,
      by_person: a.by_person,
      units: p?.units.length,
      intended_differences: (p?.intended_differences ?? []).map((d) => d.id),
    },
    { by: a.by },
  );
  // the rule set is pinned with the plan (design 2.5): rules do not change under a running migration
  if (!pinnedRules(ctx)) appendEvent(root, 'rules-pinned', { rules: currentPin(ctx) }, { by: a.by });
  return { digest, by_person: a.by_person };
}

export const journalPath = (root: string) => harnessFile(root, 'journal');
