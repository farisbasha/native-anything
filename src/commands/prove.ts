import type { Values } from '../cli-options.js';
import { hasMigration } from '../core/harness/layout.js';
import { loadPlan } from '../core/harness/plan.js';
import { proveUnits } from '../core/harness/prove.js';
import { type Context, loadContext, type RunData } from '../core/harness/state.js';
import { status } from '../core/harness/status.js';
import { rootOf, who } from './harness-util.js';
import { LEGACY_COMMANDS } from './legacy.js';
import { RUNNERS } from './prove-runners.js';

/**
 * After a pass that followed a failed run: the one moment a lesson exists. Printed once per fix, with the failed run
 * filled in, instead of a rule every fix step carries (the harness eval showed nobody acts on that one).
 */
export function localRuleHint(ctx: Context, unit: string, run: string): string | undefined {
  const runs = ctx.events
    .filter((e) => e.type === 'run-recorded' && e.data.unit === unit)
    .map((e) => e.data as unknown as RunData);
  const i = runs.findIndex((r) => r.run === run);
  const prev = runs[i - 1];
  if (i < 1 || runs[i].verdict !== 'pass' || prev.verdict !== 'fail') return undefined;
  // passed because of a waiver: nothing was learned about porting
  if (runs[i].waivers_used?.length) return undefined;
  return `lesson: ${unit} failed in run ${prev.run} (${(prev.first_finding ?? 'see its record').split(': ')[0]}) and passes now. If the next unit could hit the same thing, keep it:\n  rwa rules add --run ${prev.run} --id ${unit.replace(/[^a-z0-9-]/g, '-')}.01 --title "<what to do>" --text "<what to do and why>"`;
}

/**
 * `rwa prove <unit>...|--all`: in a migration (a .rewrite-anything/journal.jsonl), proves plan units: refuses when
 * the original or the judge config changed or setup is not done (gates G13, G14), compares both sides fresh (G15),
 * writes a prove record per unit and appends it to the journal (G16). Anything else (no migration, screen names,
 * `api`) is the direct comparison, unchanged.
 */
export async function cmdProve(values: Values, rest: string[]): Promise<number> {
  // the direct comparison (screens, `api`, `--noise-floor`)
  const direct = LEGACY_COMMANDS.prove;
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
  const proved = loadContext(root);
  const now = status(proved).state;
  for (const v of r.verdicts) {
    // a pass that rests on a waiver nobody approved is not a pass yet: do not print the word
    const waits = v.verdict === 'pass' && now.units[v.unit]?.state === 'waiting';
    const pass = v.items.filter((i) => i.status === 'pass').length;
    console.log(
      `${waits ? 'WAITING' : v.verdict === 'pass' ? 'PASS' : v.verdict === 'fail' ? 'FAIL' : 'ERROR'}  ${v.unit}  run ${v.run}  ${pass}/${v.items.length} item(s)${v.reason ? `  ${v.reason}` : ''}${waits ? `  not passed: ${now.units[v.unit].reason}` : ''}`,
    );
    for (const f of v.findings.filter((x) => !x.waiver).slice(0, 5))
      console.log(
        `  ${f.severity.padEnd(6)} ${f.id}  ${f.summary}${f.hint ? `\n         hint: ${f.hint}` : ''}`,
      );
    if (v.out_of_scope_changes.length)
      console.log(`  out-of-scope-change: ${v.out_of_scope_changes.join(', ')}`);
  }
  for (const v of r.verdicts) {
    const hint = localRuleHint(proved, v.unit, v.run);
    if (hint) console.log(hint);
  }
  console.log(`state: ${ids.map((id) => `${id} ${now.units[id]?.state}`).join(', ')}. Next: rwa next`);
  return r.verdicts.every((v) => v.verdict === 'pass') ? 0 : 2;
}
