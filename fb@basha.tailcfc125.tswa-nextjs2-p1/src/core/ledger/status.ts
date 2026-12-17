import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { validateParityReport } from '../schema/validate.js';
import {
  decidingEntries,
  entryApp,
  type Ledger,
  type LedgerEntry,
  PRIMARY_APP,
  proofEntries,
} from './ledger.js';

export const STABLE_MAX_AGE_DAYS = 180;
export const STABLE_MIN_STREAK = 3;
/** Cancelled runs in a row (newer than the deciding proof of an application) after which the pack is no longer verified. */
export const CANCELLED_LIMIT = 2;

/** The newest deciding proof of one application. */
export interface AppProof {
  /** The slug; `PRIMARY_APP` ('') for entries without an `app` field (the pack's first reference application). */
  app: string;
  entry: LedgerEntry;
  passing: boolean;
}

export interface ProofStatus {
  /** True when a ledger folder was read at all (an empty ledger is still a read ledger). */
  ledgerRead: boolean;
  /** The newest entry of the first application that counts (`prove` or `repro`); of the newest application when none is first. */
  entry?: LedgerEntry;
  /** The newest deciding proof of each application, primary first. `verified` needs every one of them to pass. */
  apps: AppProof[];
  /** Consecutive passing entries, newest first. */
  streak: number;
  /** How many of those passing entries were scheduled re-proofs. */
  repros: number;
  ageDays?: number;
  /** Why the pack is not at least verified; empty means the ledger backs `verified`. */
  reasons: string[];
  /** Cancelled runs newer than the deciding proof of their application, newest first. */
  cancelled: LedgerEntry[];
  /** Set when the port in the checkout differs from the one that was proven. */
  portChanged: boolean;
}

const day = 86_400_000;

/** What the ledger says about one pack. Pure: no network, no clock except `now`. */
export function proofStatus(
  ledger: Ledger | undefined,
  pack: string,
  now: Date,
  portTree?: string,
): ProofStatus {
  const st: ProofStatus = {
    ledgerRead: !!ledger?.root,
    apps: [],
    streak: 0,
    repros: 0,
    reasons: [],
    cancelled: [],
    portChanged: false,
  };
  if (!ledger?.root) {
    st.reasons.push('no proof ledger was read (use --ledger <dir> or run `rwa ledger pull`)');
    return st;
  }
  const mine = ledger.forPack(pack);
  const bad = mine.filter((e) => !e.counts);
  const entries = decidingEntries(ledger, pack);
  if (entries.length === 0) {
    st.reasons.push(
      bad.length
        ? `no ledger entry counts (${bad[0].key}: ${bad[0].problems[0]})`
        : 'no entry in the proof ledger for this pack',
    );
    return st;
  }
  const latest = entries[0];
  // Newest proof per application. A later pass on another application never hides an application that fails: the ladder
  // reads every one of them, so adding an application can only make `verified` harder to keep, never easier.
  const newest = new Map<string, LedgerEntry>();
  for (const e of entries) if (!newest.has(entryApp(e))) newest.set(entryApp(e), e);
  st.apps = [...newest.entries()]
    .map(([app, entry]) => ({ app, entry, passing: entry.meta.result === 'pass' }))
    .sort((a, b) =>
      a.app === b.app
        ? 0
        : a.app === PRIMARY_APP
          ? -1
          : b.app === PRIMARY_APP
            ? 1
            : a.app.localeCompare(b.app),
    );
  // A cancelled run does not decide, but it is never hidden, and cancelling every new proof cannot keep an old pass alive.
  for (const e of proofEntries(ledger, pack)) {
    if (e.meta.result !== 'cancelled') continue;
    const decided = newest.get(entryApp(e));
    if (!decided || e.meta.recorded > decided.meta.recorded) st.cancelled.push(e);
  }
  for (const app of new Set(st.cancelled.map(entryApp))) {
    const n = st.cancelled.filter((e) => entryApp(e) === app).length;
    if (n >= CANCELLED_LIMIT)
      st.reasons.push(
        `the last ${n} proofs${app === PRIMARY_APP ? '' : ` of application "${app}"`} were cancelled before they finished (${st.cancelled.find((e) => entryApp(e) === app)?.meta.run.url})`,
      );
  }
  for (const a of st.apps) {
    const of = a.app === PRIMARY_APP ? '' : ` of application "${a.app}"`;
    if (!a.passing)
      st.reasons.push(
        `the latest proof${of} ${a.entry.meta.result === 'fail' ? 'failed' : 'could not run'} (${a.entry.meta.run.url})`,
      );
    const errs = validateParityReport(a.entry.report as never);
    if (errs.length) st.reasons.push(`the latest report${of} is not a valid proof report: ${errs[0]}`);
  }
  // `stable` counts one application's runs in a row (the first application's, else the newest one's), so a pass on a second
  // application never stands in for a missing re-proof; and the proof is as old as the OLDEST application's newest proof.
  const streakApp = newest.has(PRIMARY_APP) ? PRIMARY_APP : entryApp(latest);
  for (const e of entries.filter((x) => entryApp(x) === streakApp)) {
    if (e.meta.result !== 'pass') break;
    st.streak++;
    if (e.meta.kind === 'repro') st.repros++;
  }
  const times = st.apps.map((a) => Date.parse(a.entry.meta.recorded)).filter((x) => !Number.isNaN(x));
  if (times.length === st.apps.length) st.ageDays = (now.getTime() - Math.min(...times)) / day;
  // The port folder in the checkout is the first application's (examples/*/proof.json); compare it with that proof.
  const primary = newest.get(PRIMARY_APP) ?? (newest.size === 1 ? latest : undefined);
  // The entry the catalog links (report, run, date) is the first application's; the others are in `apps`.
  st.entry = newest.get(PRIMARY_APP) ?? latest;
  if (portTree && primary?.meta.port.tree && portTree !== primary.meta.port.tree) st.portChanged = true;
  return st;
}

/** Everything the ladder needs beyond `proofStatus`: the verified/stable decision for the proof part only. */
export function ladderFromProof(
  st: ProofStatus,
  maintainers: number,
): { verified: boolean; stable: boolean; stableGaps: string[] } {
  const verified = st.reasons.length === 0;
  const stableGaps: string[] = [];
  if (maintainers < 2) stableGaps.push('stable needs at least two maintainers');
  if (st.streak < STABLE_MIN_STREAK || st.repros < STABLE_MIN_STREAK - 1)
    stableGaps.push(
      `stable needs ${STABLE_MIN_STREAK} passing proofs in a row, at least ${STABLE_MIN_STREAK - 1} of them scheduled re-proofs (have ${st.streak} and ${st.repros})`,
    );
  if (st.ageDays === undefined || st.ageDays > STABLE_MAX_AGE_DAYS)
    stableGaps.push(`stable needs a proof from the last ${STABLE_MAX_AGE_DAYS} days`);
  return { verified, stable: verified && stableGaps.length === 0, stableGaps };
}

/**
 * Git tree hash of the port folder a pack's proof judges, read from the checkout (`examples/*\/proof.json` names the
 * pack and the port folder). Undefined when git or the folder is not available (tests, npm installs).
 */
export function currentPortTree(root: string, pack: string): string | undefined {
  const tree = (rel: string): string | undefined => {
    const r = spawnSync('git', ['rev-parse', `HEAD:${rel}`], {
      cwd: root,
      encoding: 'utf8',
      timeout: 10_000,
    });
    return r.status === 0 ? r.stdout.trim() : undefined;
  };
  const ex = path.join(root, 'examples');
  for (const d of fs.existsSync(ex) ? fs.readdirSync(ex) : []) {
    const f = path.join(ex, d, 'proof.json');
    if (!fs.existsSync(f)) continue;
    try {
      const p = JSON.parse(fs.readFileSync(f, 'utf8')) as { pack?: string; id?: string; portDir?: string };
      if ((p.pack ?? p.id) !== pack || !p.portDir) continue;
      return tree(`examples/${d}/${p.portDir}`);
    } catch {}
  }
  // web proofs live next to their pack: packs/<pack>/examples/<name>/web-proof.json
  const wx = path.join(root, 'packs', pack, 'examples');
  for (const d of fs.existsSync(wx) ? fs.readdirSync(wx) : []) {
    const f = path.join(wx, d, 'web-proof.json');
    if (!fs.existsSync(f)) continue;
    try {
      const p = JSON.parse(fs.readFileSync(f, 'utf8')) as { pack?: string; app?: string; portDir?: string };
      if (p.app) continue; // a second application: the hash is compared with the first one's proof
      if ((p.pack ?? pack) !== pack || !p.portDir) continue;
      return tree(`packs/${pack}/examples/${d}/${p.portDir}`);
    } catch {}
  }
  return undefined;
}
