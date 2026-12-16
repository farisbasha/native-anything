import type { Values } from '../cli-options.js';
import { findRoot, hasMigration } from '../core/harness/layout.js';
import { loadContext } from '../core/harness/state.js';
import { renderStatus, status } from '../core/harness/status.js';

/**
 * `rwa status [--verify] [--json] [--dir <root>]`: where the migration stands, derived from the journal and the files
 * on disk (state.json is rewritten from them). `--verify` replays the hash chain and checks every prove record; exit 1
 * when the journal is broken or a record was edited. Guide: docs/harness.md.
 */
export function cmdStatus(values: Values, _rest: string[]): number {
  const root = values.dir ?? findRoot(process.cwd());
  if (!hasMigration(root)) {
    console.error('no migration here (no .rewrite-anything/journal.jsonl). Start one with: rwa start');
    return 1;
  }
  const ctx = loadContext(root);
  const r = status(ctx, { verify: values.verify });
  if (values.json)
    console.log(JSON.stringify(values.verify ? { ...r.state, verify: r.verify } : r.state, null, 2));
  else process.stdout.write(renderStatus(r, ctx));
  if (values.verify && (ctx.journalProblems.length || r.verify.some((v) => v.startsWith('record-'))))
    return 1;
  return 0;
}
