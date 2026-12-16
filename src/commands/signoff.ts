import type { Values } from '../cli-options.js';
import { HarnessError } from '../core/harness/loop.js';
import { loadPlan } from '../core/harness/plan.js';
import { signoff } from '../core/harness/signoff.js';
import { harnessAction, rootOf, who } from './harness-util.js';
import { RUNNERS } from './prove-runners.js';

/**
 * `rwa signoff`: the last phase (gates G18 to G22). Every unit passed and fresh or an exception, no pending waiver,
 * a coverage statement, a full re-run on fresh captures and (API) held-out probes from a seed drawn now; then writes
 * .rewrite-anything/handover.json and HANDOVER.md. Guide: docs/loop.md.
 */
export async function cmdSignoff(values: Values, _rest: string[]): Promise<number> {
  const root = rootOf(values);
  try {
    const plan = loadPlan(root);
    if (!plan) throw new HarnessError('no-plan', '.rewrite-anything/plan.json is missing');
    const r = await signoff(root, RUNNERS[plan.mode], {
      by: who(values),
      seed: process.env.RWA_SIGNOFF_SEED,
    });
    if (values.json) console.log(JSON.stringify(r, null, 2));
    else {
      for (const g of r.gates) console.log(`${g.ok ? 'ok  ' : 'FAIL'} ${g.gate.padEnd(4)} ${g.detail}`);
      console.log(
        r.ok
          ? 'Signed off. Wrote .rewrite-anything/handover.json and HANDOVER.md: give HANDOVER.md to the user.'
          : 'Not signed off. Fix the gates above (rwa next says how), then rwa signoff again.',
      );
    }
    return r.ok ? 0 : 1;
  } catch (e) {
    return harnessAction(() => {
      throw e;
    });
  }
}
