import type { Values } from '../cli-options.js';
import { hasMigration } from '../core/harness/layout.js';
import { loadPlan } from '../core/harness/plan.js';
import { proveUnits } from '../core/harness/prove.js';
import { loadContext } from '../core/harness/state.js';
import { status } from '../core/harness/status.js';
import { rootOf, who } from './harness-util.js';
import { LEGACY_COMMANDS } from './legacy.js';
import { RUNNERS } from './prove-runners.js';

/**
 * `rwa prove <unit>...|--all`: in a migration (a .rewrite-anything/journal.jsonl), proves plan units: refuses when
 * the original or the judge config changed or setup is not done (gates G13, G14), compares both sides fresh (G15),
 * writes a prove record per unit and appends it to the journal (G16). Anything else (no migration, screen names,
 * `api`) is the direct comparison, unchanged.
 */
export async function cmdProve(values: Values, rest: string[]): Promise<number> {
  // the direct comparison: `parity` until the rename to `prove` lands, `prove` after it
  const legacy = LEGACY_COMMANDS as Record<
    string,
    ((v: Values, r: string[]) => Promise<number> | number) | undefined
  >;
  const direct = (legacy.prove ?? legacy.parity) as NonNullable<(typeof legacy)[string]>;
  const root = rootOf(values);
  // RWA_PROVE_DIRECT: set by the mode runners, which call the direct comparison from inside a migration
  const plan = hasMigration(root) && !process.env.RWA_PROVE_DIRECT ? loadPlan(root) : undefined;
  const unitIds = new Set(plan?.units.map((u) => u.id) ?? []);
  const asUnits =
    plan && (values.all ? rest.length === 0 : rest.length > 0 && rest.every((r) => unitIds.has(r)));
  if (!asUnits) return direct(values, rest);
  const ids = values.all ? [...unitIds] : rest;
  const r = await proveUnits(root, ids, RUNNERS[plan.mode], { by: who(values) });
  if (r.lockUpdated)
    console.log(`judge lock updated (allowed change: ${r.lockUpdated}); passed units are stale`);
  if (r.refused.length) {
    for (const x of r.refused) console.error(`refused: ${x}`);
    console.error('Next: rwa next');
    return 1;
  }
  for (const v of r.verdicts) {
    const pass = v.items.filter((i) => i.status === 'pass').length;
    console.log(
      `${v.verdict === 'pass' ? 'PASS' : v.verdict === 'fail' ? 'FAIL' : 'ERROR'}  ${v.unit}  run ${v.run}  ${pass}/${v.items.length} item(s)${v.reason ? `  ${v.reason}` : ''}`,
    );
    for (const f of v.findings.filter((x) => !x.waiver).slice(0, 5))
      console.log(
        `  ${f.severity.padEnd(6)} ${f.id}  ${f.summary}${f.hint ? `\n         hint: ${f.hint}` : ''}`,
      );
    if (v.out_of_scope_changes.length)
      console.log(`  out-of-scope-change: ${v.out_of_scope_changes.join(', ')}`);
  }
  const ctx = loadContext(root);
  const s = status(ctx).state;
  console.log(`state: ${ids.map((id) => `${id} ${s.units[id]?.state}`).join(', ')}. Next: rwa next`);
  return r.verdicts.every((v) => v.verdict === 'pass') ? 0 : 2;
}
