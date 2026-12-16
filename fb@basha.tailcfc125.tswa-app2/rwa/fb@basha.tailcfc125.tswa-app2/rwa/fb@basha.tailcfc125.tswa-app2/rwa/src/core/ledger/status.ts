import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { validateParityReport } from '../schema/validate.js';
import { decidingEntries, type Ledger, type LedgerEntry } from './ledger.js';

export const STABLE_MAX_AGE_DAYS = 180;
export const STABLE_MIN_STREAK = 3;

export interface ProofStatus {
  /** True when a ledger folder was read at all (an empty ledger is still a read ledger). */
  ledgerRead: boolean;
  /** The newest entry that counts (`prove` or `repro`). */
  entry?: LedgerEntry;
  /** Consecutive passing entries, newest first. */
  streak: number;
  /** How many of those passing entries were scheduled re-proofs. */
  repros: number;
  ageDays?: number;
  /** Why the pack is not at least verified; empty means the ledger backs `verified`. */
  reasons: string[];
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
    streak: 0,
    repros: 0,
    reasons: [],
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
  st.entry = latest;
  for (const e of entries) {
    if (e.meta.result !== 'pass') break;
    st.streak++;
    if (e.meta.kind === 'repro') st.repros++;
  }
  if (latest.meta.result !== 'pass')
    st.reasons.push(
      `the latest proof ${latest.meta.result === 'fail' ? 'failed' : 'could not run'} (${latest.meta.run.url})`,
    );
  const errs = validateParityReport(latest.report as never);
  if (errs.length) st.reasons.push(`the latest report is not a valid parity report: ${errs[0]}`);
  const t = Date.parse(latest.meta.recorded);
  if (!Number.isNaN(t)) st.ageDays = (now.getTime() - t) / day;
  if (portTree && latest.meta.port.tree && portTree !== latest.meta.port.tree) st.portChanged = true;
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
      const p = JSON.parse(fs.readFileSync(f, 'utf8')) as { pack?: string; portDir?: string };
      if ((p.pack ?? pack) !== pack || !p.portDir) continue;
      return tree(`packs/${pack}/examples/${d}/${p.portDir}`);
    } catch {}
  }
  return undefined;
}
