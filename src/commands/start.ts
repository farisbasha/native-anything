import type { Values } from '../cli-options.js';
import { detectStacks } from '../core/detect/engine.js';
import { hasMigration } from '../core/harness/layout.js';
import { startMigration } from '../core/harness/loop.js';
import { startCheck } from '../core/harness/start-check.js';
import { harnessAction, rootOf, who } from './harness-util.js';

/**
 * `rwa start [--to <target>] [--pack <id>] [--approvals human|auto]`: opens a migration in the current folder (the
 * journal) and writes .rewrite-anything/detect.json, the starting point for discovery.json. `rwa start --check`
 * (gates G2, G3): runs the original's confirmed run command from discovery.json, waits until it answers, stops it and
 * records the original's fingerprint. Then: rwa next. Guide: docs/status.md.
 */
export async function cmdStart(values: Values, _rest: string[]): Promise<number> {
  const root = values.dir ?? (values.check ? rootOf(values) : process.cwd());
  if (values.check) {
    try {
      const results = await startCheck(root, { by: who(values) });
      for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.dir}: ${r.detail}`);
      if (results.length === 0) console.log('FAIL no stack with a run command in discovery.json');
      const ok = results.length > 0 && results.every((r) => r.ok);
      console.log(
        ok
          ? 'gates G2 and G3 recorded. Next: rwa next'
          : 'Fix the run command in discovery.json and run rwa start --check again.',
      );
      return ok ? 0 : 1;
    } catch (e) {
      return harnessAction(() => {
        throw e;
      });
    }
  }
  const approvals = values.approvals ?? 'human';
  if (approvals !== 'human' && approvals !== 'auto') throw new Error('--approvals must be human or auto');
  return harnessAction(() => {
    const existed = hasMigration(root);
    startMigration(root, {
      to: values.to,
      pack: values.pack,
      approvals,
      detect: existed ? undefined : detectStacks(root),
      by: who(values),
    });
    console.log(
      existed
        ? 'A migration is already started here. Next: rwa next'
        : `Migration started (approvals: ${approvals}${approvals === 'auto' ? ', recorded as "not approved by a person"' : ''}). Wrote .rewrite-anything/detect.json. Next: rwa next`,
    );
    return 0;
  });
}
