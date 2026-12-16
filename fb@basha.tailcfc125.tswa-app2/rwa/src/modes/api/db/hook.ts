import type { RunHooks } from '../replay/run.js';
import type { ApiConfig, RunResult } from '../types.js';
import { type DbSnapshot, snapshotSide } from './snapshot.js';

/** Run hook: after the requests of a run, snapshot the side's database into `result.extras.db`. */
export function dbHook(cfg: ApiConfig): Pick<RunHooks, 'afterRun'> {
  return {
    async afterRun(ctx, result) {
      if (!cfg.db) return;
      result.extras.db = await snapshotSide(cfg, ctx.side, cfg.db);
    },
  };
}

export const snapshotOf = (r: RunResult): DbSnapshot | undefined => r.extras.db as DbSnapshot | undefined;
