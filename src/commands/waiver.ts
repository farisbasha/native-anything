import type { Values } from '../cli-options.js';
import { loadContext, waivers } from '../core/harness/state.js';
import { approveWaiver, proposeWaiver, rejectWaiver } from '../core/harness/waiver-flow.js';
import { harnessAction, rootOf, who } from './harness-util.js';

const USAGE =
  'usage: rwa waiver propose --unit <unit> --finding <id> --reason "<why>" [--match <text>] | approve <id> | reject <id> | list [--json]';

/**
 * `rwa waiver propose|approve|reject|list`: the waiver flow of a migration. The agent proposes, a person decides
 * (approvals `human`: only in a terminal). A pending waiver does not count: the unit is `waiting`. Guide: docs/loop.md.
 */
export function cmdWaiver(values: Values, rest: string[]): number {
  const [sub, id] = rest;
  const root = rootOf(values);
  return harnessAction(() => {
    if (sub === 'propose') {
      if (!values.unit || !values.finding || !values.reason) throw new Error(USAGE);
      const w = proposeWaiver(
        root,
        { unit: values.unit, finding: values.finding, reason: values.reason, match: values.match },
        who(values),
      );
      console.log(
        `${w.id} proposed for ${w.unit} (${w.finding}: ${w.summary}). It counts only once a person runs: rwa waiver approve ${w.id}`,
      );
      return 0;
    }
    if (sub === 'approve' || sub === 'reject') {
      if (!id) throw new Error(USAGE);
      const fn = sub === 'approve' ? approveWaiver : rejectWaiver;
      const a = fn(root, id, { by: who(values), interactive: !!process.stdin.isTTY });
      console.log(
        `${id} ${sub === 'approve' ? 'approved' : 'rejected'}${a.by_person ? ` by ${a.by}` : ' (auto: not approved by a person)'}. Next: rwa next`,
      );
      return 0;
    }
    if (sub === 'list') {
      const list = [...waivers(loadContext(root)).values()];
      if (values.json) console.log(JSON.stringify(list, null, 2));
      else if (!list.length) console.log('no waivers in this migration');
      else
        for (const w of list) {
          const who_ =
            w.status === 'pending'
              ? 'waiting for a person'
              : `${w.status} by ${w.by_person === false ? 'auto (not a person)' : (w.by ?? '?')}`;
          console.log(
            `${w.id}  ${w.unit ?? ''}  ${w.status.padEnd(8)} ${who_}\n      ${w.item}: ${w.summary}\n      why: ${w.reason}`,
          );
        }
      return 0;
    }
    throw new Error(USAGE);
  });
}
