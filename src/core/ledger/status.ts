import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { validateParityReport } from '../schema/validate.js';
import {
  decidingEntries,
  entryApp,
  entryPlatform,
  type Ledger,
  type LedgerEntry,
  type Platform,
  PRIMARY_APP,
  proofEntries,
} from './ledger.js';

export const STABLE_MAX_AGE_DAYS = 180;
export const STABLE_MIN_STREAK = 3;
/** Cancelled runs in a row (newer than the deciding proof of an application) after which the pack is no longer verified. */
export const CANCELLED_LIMIT = 2;

/** The newest deciding proof of one application on one platform (platform is undefined for packs that declare none). */
export interface AppProof {
  /** The slug; `PRIMARY_APP` ('') for entries without an `app` field (the pack's first reference application). */
  app: string;
  platform?: Platform;
  entry: LedgerEntry;
  passing: boolean;
}

export interface ProofStatus {
  /** True when a ledger folder was read at all (an empty ledger is still a read ledger). */
  ledgerRead: boolean;
  /** The newest entry of the first application that counts (`prove` or `repro`); of the newest application when none is first. */
  entry?: LedgerEntry;
  /** The newest deciding proof of each application on each declared platform, primary first. `verified` needs every one of them to pass. */
  apps: AppProof[];
  /** Platform the pack declares that an application has no deciding proof for yet (application '' = the first one). */
  missing: { app: string; platform: Platform }[];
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
  /** The platforms the pack declares (`declaredPlatforms`); empty for API packs, where no platform decides. */
  platforms: readonly Platform[] = [],
): ProofStatus {
  const st: ProofStatus = {
    ledgerRead: !!ledger?.root,
    apps: [],
    missing: [],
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
  const all = decidingEntries(ledger, pack);
  // With declared platforms an entry decides only on a platform the pack claims; an entry whose platform cannot be told does not decide.
  const entries = platforms.length
    ? all.filter((e) => platforms.includes(entryPlatform(e) as Platform))
    : all;
  if (entries.length === 0) {
    st.reasons.push(
      bad.length
        ? `no ledger entry counts (${bad[0].key}: ${bad[0].problems[0]})`
        : all.length
          ? `no proof on ${platforms.join(' or ')} in the proof ledger yet`
          : 'no entry in the proof ledger for this pack',
    );
    return st;
  }
  const latest = entries[0];
  const keyOf = (e: LedgerEntry) => `${entryApp(e)}\u0000${platforms.length ? (entryPlatform(e) ?? '') : ''}`;
  // Newest proof per application and platform. A later pass on another application or platform never hides one that fails:
  // the ladder reads every one of them, so adding an application or a platform can only make `verified` harder to keep.
  const newest = new Map<string, LedgerEntry>();
  for (const e of entries) if (!newest.has(keyOf(e))) newest.set(keyOf(e), e);
  const newestApp = new Map<string, LedgerEntry>();
  for (const e of entries) if (!newestApp.has(entryApp(e))) newestApp.set(entryApp(e), e);
  const appOrder = (a: string, b: string) =>
    a === b ? 0 : a === PRIMARY_APP ? -1 : b === PRIMARY_APP ? 1 : a.localeCompare(b);
  const order = platforms.length ? platforms : [undefined];
  for (const app of [...newestApp.keys()].sort(appOrder)) {
    for (const platform of order) {
      const entry = newest.get(`${app}\u0000${platform ?? ''}`);
      if (entry) st.apps.push({ app, platform, entry, passing: entry.meta.result === 'pass' });
      else if (platform) st.missing.push({ app, platform });
    }
  }
  // A cancelled run does not decide, but it is never hidden, and cancelling every new proof cannot keep an old pass alive.
  for (const e of proofEntries(ledger, pack)) {
    if (e.meta.result !== 'cancelled') continue;
    if (platforms.length && !platforms.includes(entryPlatform(e) as Platform)) continue;
    const decided = newest.get(keyOf(e));
    if (!decided || e.meta.recorded > decided.meta.recorded) st.cancelled.push(e);
  }
  for (const key of new Set(st.cancelled.map(keyOf))) {
    const mine = st.cancelled.filter((e) => keyOf(e) === key);
    const app = entryApp(mine[0]);
    const plat = platforms.length ? entryPlatform(mine[0]) : undefined;
    if (mine.length >= CANCELLED_LIMIT)
      st.reasons.push(
        `the last ${mine.length} proofs${plat ? ` on ${plat}` : ''}${app === PRIMARY_APP ? '' : ` of application "${app}"`} were cancelled before they finished (${mine[0].meta.run.url})`,
      );
  }
  for (const m of st.missing)
    st.reasons.push(`no ${m.platform} proof yet${m.app === PRIMARY_APP ? '' : ` of application "${m.app}"`}`);
  for (const a of st.apps) {
    const of = `${a.platform ? ` on ${a.platform}` : ''}${a.app === PRIMARY_APP ? '' : ` of application "${a.app}"`}`;
    if (!a.passing)
      st.reasons.push(
        `the latest proof${of} ${a.entry.meta.result === 'fail' ? 'failed' : 'could not run'} (${a.entry.meta.run.url})`,
      );
    const errs = validateParityReport(a.entry.report as never);
    if (errs.length) st.reasons.push(`the latest report${of} is not a valid proof report: ${errs[0]}`);
  }
  // `stable` counts one application's runs in a row (the first application's, else the newest one's), so a pass on a second
  // application never stands in for a missing re-proof; and the proof is as old as the OLDEST application's newest proof.
  const streakApp = newestApp.has(PRIMARY_APP) ? PRIMARY_APP : entryApp(latest);
  for (const e of entries.filter((x) => entryApp(x) === streakApp)) {
    if (e.meta.result !== 'pass') break;
    st.streak++;
    if (e.meta.kind === 'repro') st.repros++;
  }
  const times = st.apps.map((a) => Date.parse(a.entry.meta.recorded)).filter((x) => !Number.isNaN(x));
  if (times.length === st.apps.length && st.missing.length === 0)
    st.ageDays = (now.getTime() - Math.min(...times)) / day;
  // The port folder in the checkout is the first application's (examples/*/proof.json); compare it with that proof.
  const primary = newestApp.get(PRIMARY_APP) ?? (newestApp.size === 1 ? latest : undefined);
  // The entry the catalog links (report, run, date) is the first application's; the others are in `apps`.
  st.entry = newestApp.get(PRIMARY_APP) ?? latest;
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
