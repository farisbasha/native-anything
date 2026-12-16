import type { Values } from '../cli-options.js';
import { hasMigration } from '../core/harness/layout.js';
import { nextStep, renderNext } from '../core/harness/next.js';
import { rulesHook } from '../core/harness/rule-sources.js';
import { loadContext } from '../core/harness/state.js';
import { status } from '../core/harness/status.js';
import { rootOf } from './harness-util.js';

/**
 * `rwa next [--json] [--unit <id>]`: the one step to do now: phase, unit, action, the rules for the step, the file
 * to produce and the check that decides it (rewrite-anything/next@0 with --json). Changes nothing but the state.json
 * cache. Guide: docs/status.md.
 */
export function cmdNext(values: Values, _rest: string[]): number {
  const root = rootOf(values);
  if (!hasMigration(root)) {
    console.error('no migration here. Start one in the project folder with: rwa start');
    return 1;
  }
  const ctx = loadContext(root);
  status(ctx);
  const n = nextStep(ctx, { unit: values.unit, rulesFor: rulesHook });
  if (values.json) console.log(JSON.stringify(n, null, 2));
  else process.stdout.write(renderNext(n));
  return 0;
}
