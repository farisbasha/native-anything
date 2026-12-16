import path from 'node:path';

import { emptyLedger, type Ledger, loadLedger, resolveLedgerDir } from '../ledger/ledger.js';

/**
 * Which proof ledger decides what goes into the npm package (`scripts/stage-packs.mjs`, run by `prepack`).
 *
 * A `proofs/` folder left in a clone by an earlier `rwa ledger pull` is a snapshot: new proofs land on the `proofs`
 * branch without touching main, so an old snapshot silently drops every pack verified since. The package is therefore
 * staged from a fresh pull, always, unless `RWA_LEDGER` names a folder on purpose. A failed pull stops the packaging;
 * it never falls back to the old snapshot. `RWA_ALLOW_NO_LEDGER=1` stages with an empty ledger (no packs shipped).
 */
export type StagingLedger =
  | { ok: true; ledger: Ledger; source: 'env' | 'pulled' | 'none'; dir?: string }
  | { ok: false; error: string };

export interface StagingLedgerOptions {
  env?: NodeJS.ProcessEnv;
  /** Replaces `dest` with the current `proofs` branch; returns false when that failed. */
  pull: (dest: string) => boolean;
}

export function stagingLedger(root: string, opts: StagingLedgerOptions): StagingLedger {
  const env = opts.env ?? process.env;
  if (env.RWA_LEDGER) {
    const dir = resolveLedgerDir(root, env.RWA_LEDGER);
    if (!dir) return { ok: false, error: `RWA_LEDGER=${env.RWA_LEDGER} is not a folder` };
    return { ok: true, ledger: loadLedger(dir), source: 'env', dir };
  }
  const dest = path.join(root, 'proofs');
  if (opts.pull(dest)) {
    const dir = resolveLedgerDir(root, dest);
    if (dir) return { ok: true, ledger: loadLedger(dir), source: 'pulled', dir };
  }
  if (env.RWA_ALLOW_NO_LEDGER === '1') return { ok: true, ledger: emptyLedger(), source: 'none' };
  return {
    ok: false,
    error:
      'the proof ledger could not be pulled, so the package would not know which packs are verified. ' +
      'Fix the network or git remote and retry, set RWA_LEDGER=<dir> to use a ledger folder on purpose, ' +
      'or RWA_ALLOW_NO_LEDGER=1 to ship no packs. An old ./proofs folder is never used on its own.',
  };
}
