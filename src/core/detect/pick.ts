import path from 'node:path';

import { detectStacks } from './engine.js';
import type { Stack } from './types.js';

export interface Picked {
  /** The stack that matched, in the folder itself or else the first one below it (registry order). */
  stack?: Stack;
  /** Absolute folder of `stack`. */
  dir?: string;
  /** Every stack the registry found, for messages ("found Nuxt in ."). */
  found: Stack[];
}

/**
 * Picks the stack a command works on from the detector registry (the same brain as `rwa detect`), so `rwa routes`,
 * `rwa inventory` and `rwa assess` never disagree with `rwa detect` about what a folder is. Reads files only.
 */
export function pickStack(root: string, accept: (s: Stack) => boolean): Picked {
  const abs = path.resolve(root);
  const found = detectStacks(abs).stacks;
  const ok = found.filter(accept);
  const stack = ok.find((s) => s.dir === '.') ?? ok[0];
  return { stack, dir: stack ? path.join(abs, stack.dir) : undefined, found };
}

/** `Nuxt in ., Express in apps/api` (or `nothing recognised`). */
export function describeFound(found: Stack[]): string {
  return found.length
    ? found
        .slice(0, 6)
        .map((s) => `${s.framework} in ${s.dir}`)
        .join(', ')
    : 'nothing recognised';
}
