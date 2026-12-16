import type { Values } from '../cli-options.js';
import { actor } from '../core/harness/journal.js';
import { findRoot } from '../core/harness/layout.js';
import { HarnessError } from '../core/harness/loop.js';

/** The migration root: --dir, else the nearest folder up with a journal, else the current folder. */
export const rootOf = (values: Values): string => values.dir ?? findRoot(process.cwd());

/** Who runs the command: --as, RWA_ACTOR, else the OS user. */
export const who = (values: Values): string => actor(values.as);

/** Runs a harness action; a HarnessError prints its code and message and exits 1. */
export function harnessAction(fn: () => number | undefined): number {
  try {
    return fn() ?? 0;
  } catch (e) {
    if (e instanceof HarnessError) {
      console.error(e.message);
      return 1;
    }
    throw e;
  }
}
