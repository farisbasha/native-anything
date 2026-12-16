import type { Values } from '../cli-options.js';
import { blockUnit, unblockUnit } from '../core/harness/loop.js';
import { harnessAction, rootOf, who } from './harness-util.js';

/**
 * `rwa block <unit> --reason "..."`: the honest exit when a unit cannot pass after real attempts. The unit goes to the
 * person with the reason; the migration goes on with the other units. `rwa block <unit> --undo` reopens it.
 */
export function cmdBlock(values: Values, rest: string[]): number {
  const [unit] = rest;
  if (!unit) throw new Error('usage: rwa block <unit> --reason "<what fails and what you tried>" | --undo');
  return harnessAction(() => {
    if (values.undo) {
      unblockUnit(rootOf(values), unit, who(values));
      console.log(`${unit} is open again`);
      return 0;
    }
    if (!values.reason) throw new Error('rwa block needs --reason "<what fails and what you tried>"');
    blockUnit(rootOf(values), unit, values.reason, who(values));
    console.log(
      `${unit} is blocked. It is listed for the person in rwa status and the hand-over. Next: rwa next`,
    );
    return 0;
  });
}
