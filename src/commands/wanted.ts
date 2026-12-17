import fs from 'node:fs';

import type { Values } from '../cli-options.js';
import { loadLedgerFor } from '../core/ledger/ledger.js';
import { buildCatalog } from '../core/packs/catalog.js';
import { findPacksRoot } from '../core/packs/manifest.js';
import {
  CATEGORIES,
  countByCategory,
  DIFFICULTIES,
  loadWanted,
  PROOF_MODES,
  validateWanted,
  WANTED_FILE,
  WANTED_STATUSES,
  type WantedRow,
  wantedRows,
} from '../core/packs/wanted.js';
import { c } from '../core/util/log.js';

const oneOf = (flag: string, v: string | undefined, allowed: readonly string[]): string | undefined => {
  if (v === undefined) return undefined;
  if (!allowed.includes(v)) throw new Error(`--${flag} must be one of: ${allowed.join(', ')}`);
  return v;
};

/**
 * `rwa wanted [--category c] [--difficulty S|M|L] [--proof web|api|app|gap] [--status s] [--json]`: the catalogue of
 * migrations nobody has built yet (packs/wanted.yaml), with each status computed from the packs and the proof ledger.
 * `rwa wanted --check` validates the file (exit 1 on a problem). Needs a checkout of the repository.
 */
export function cmdWanted(values: Values, _rest: string[]): number {
  const root = findPacksRoot(values.dir ?? process.cwd());
  const file = root ? loadWanted(root) : undefined;
  if (!root || !file) {
    console.error(
      `no ${WANTED_FILE} here: the wanted catalogue lives in a checkout of https://github.com/farisbasha/rewrite-anything`,
    );
    return 1;
  }
  const errs = validateWanted(file, root);
  if (values.check) {
    for (const e of errs) console.error(`${c.red('error')} ${e}`);
    console.log(
      errs.length
        ? `${WANTED_FILE}: ${errs.length} problem(s)`
        : `${WANTED_FILE}: ${file.entries.length} entries, all valid`,
    );
    return errs.length ? 1 : 0;
  }
  if (errs.length)
    console.error(c.yellow(`${WANTED_FILE} has ${errs.length} problem(s): run rwa wanted --check`));
  const category = oneOf('category', values.category, Object.keys(CATEGORIES));
  const difficulty = oneOf('difficulty', values.difficulty, DIFFICULTIES);
  const proof = oneOf('proof', values.proof, Object.keys(PROOF_MODES));
  const status = oneOf('status', values.status, WANTED_STATUSES);
  const ledger = loadLedgerFor(root, values.ledger);
  const rows = wantedRows(file, buildCatalog(root, { ledger }), new Date()).filter(
    (r) =>
      (!category || r.category === category) &&
      (!difficulty || r.difficulty === difficulty) &&
      (!proof || (proof === 'gap' ? Boolean(r.gap) : r.proof === proof)) &&
      (!status || r.status === status),
  );
  if (values.json) {
    // Synchronous write: the CLI exits right after, and a large JSON piped through console.log would be cut short.
    writeAll(`${JSON.stringify(rows, null, 2)}\n`);
    return 0;
  }
  for (const [cat, n] of countByCategory(rows)) {
    if (!n) continue;
    console.log(`\n${c.bold(CATEGORIES[cat])} (${n})`);
    for (const r of rows.filter((x) => x.category === cat)) console.log(line(r));
  }
  console.log(
    `\n${rows.length} of ${file.entries.length} entries. Start one: ${c.bold('rwa new pack <id>')} (fills the pack from its entry). How to claim: CONTRIBUTING.md, "Claim a wanted migration".`,
  );
  if (!ledger.root)
    console.log(c.yellow('no proof ledger was read, so no row can show as verified: run `rwa ledger pull`'));
  return 0;
}

function line(r: WantedRow): string {
  const st =
    r.status === 'wanted' ? r.status : r.status === 'verified' ? c.green(r.status) : c.yellow(r.status);
  const claim = r.claim ? ` by @${r.claim.by}${r.claimExpired ? ' (expired)' : ''}` : '';
  const proof = r.proof === 'gap' ? '-' : r.proof;
  return `  ${r.id.padEnd(36)} ${r.difficulty}  ${proof.padEnd(5)}  ${st}${claim}${r.gap ? c.yellow('  (not provable yet)') : ''}`;
}

/** Write all of `text` to stdout before returning, also when stdout is a non-blocking pipe (EAGAIN). */
function writeAll(text: string): void {
  const buf = Buffer.from(text);
  for (let off = 0; off < buf.length; ) {
    try {
      off += fs.writeSync(1, buf, off);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EAGAIN') throw e;
    }
  }
}
