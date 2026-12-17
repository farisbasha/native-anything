import type { Values } from '../cli-options.js';
import { approvePlan } from '../core/harness/loop.js';
import { harnessAction, rootOf, who } from './harness-util.js';

/**
 * `rwa approve plan`: a person approves plan.json as it is now (gate G7), including its intended differences. With
 * `approvals: human` (the default) it must be run in a terminal; with `auto` it is recorded as not approved by a
 * person.
 */
export function cmdApprove(values: Values, rest: string[]): number {
  if (rest[0] !== 'plan') throw new Error('usage: rwa approve plan   (waivers: rwa waiver approve <id>)');
  return harnessAction(() => {
    const r = approvePlan(rootOf(values), { by: who(values), interactive: !!process.stdin.isTTY });
    console.log(
      `plan approved${r.by_person ? ` by ${who(values)}` : ' (auto: not approved by a person)'}. Next: rwa next`,
    );
    return 0;
  });
}
