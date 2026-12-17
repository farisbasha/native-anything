import type { Values } from '../cli-options.js';
import { lockJudge, relockJudge } from '../core/harness/judge.js';
import { HarnessError } from '../core/harness/loop.js';
import { loadPlan } from '../core/harness/plan.js';
import { harnessAction, rootOf, who } from './harness-util.js';
import { RUNNERS } from './prove-runners.js';

/**
 * `rwa judge lock`: the end of scaffold. Proves the rig on both sides (gates G8, G9, G10, G5), then locks the judge
 * config (G6): from then on `rwa prove` refuses a changed config.
 */
export async function cmdJudge(values: Values, rest: string[]): Promise<number> {
  const sub = rest[0];
  const root = rootOf(values);
  if (sub === 'lock') {
    try {
      const plan = loadPlan(root);
      if (!plan) throw new HarnessError('no-plan', 'write and approve .rewrite-anything/plan.json first');
      const gates = await lockJudge(root, RUNNERS[plan.mode], who(values));
      for (const g of gates) console.log(`${g.ok ? 'ok  ' : 'FAIL'} ${g.gate.padEnd(4)} ${g.detail}`);
      const ok = gates.every((g) => g.ok);
      console.log(
        ok ? 'Judge locked. Next: rwa next' : 'Not locked. Fix the failing gates, then rwa judge lock again.',
      );
      return ok ? 0 : 1;
    } catch (e) {
      return harnessAction(() => {
        throw e;
      });
    }
  }
  if (sub === 'relock') {
    try {
      if (!values.reason)
        throw new Error('usage: rwa judge relock --reason "<what changed and why it is right>"');
      const plan = loadPlan(root);
      const r = await relockJudge(
        root,
        values.reason,
        { by: who(values), interactive: !!process.stdin.isTTY },
        plan ? RUNNERS[plan.mode] : undefined,
      );
      for (const g of r.gates) console.log(`${g.ok ? 'ok  ' : 'FAIL'} ${g.gate.padEnd(4)} ${g.detail}`);
      console.log(
        `judge relocked${r.by_person ? ` by ${who(values)}` : ' (not approved by a person)'}: ${r.changes}. ${r.stale ? 'Every passed unit is stale now. ' : ''}Next: rwa next`,
      );
      return 0;
    } catch (e) {
      return harnessAction(() => {
        throw e;
      });
    }
  }
  throw new Error('usage: rwa judge lock | rwa judge relock --reason "<why>"');
}
