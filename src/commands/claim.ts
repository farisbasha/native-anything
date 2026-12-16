import type { Values } from '../cli-options.js';
import { claimUnit, releaseUnit } from '../core/harness/loop.js';
import { harnessAction, rootOf, who } from './harness-util.js';

/**
 * `rwa claim <unit> [--as <name>]`: take a unit so parallel agents never work on the same one (gate G11). A claim
 * expires (harness/phases.yaml claim_minutes); a second claim by someone else exits 1. `rwa release <unit>` gives it
 * back.
 */
export function cmdClaim(values: Values, rest: string[]): number {
  const [unit] = rest;
  if (!unit) throw new Error('usage: rwa claim <unit> [--as <name>]');
  return harnessAction(() => {
    const r = claimUnit(rootOf(values), unit, who(values));
    console.log(`claimed ${unit} as ${who(values)} until ${r.expires}. Next: rwa next`);
    return 0;
  });
}

export function cmdRelease(values: Values, rest: string[]): number {
  const [unit] = rest;
  if (!unit) throw new Error('usage: rwa release <unit> [--as <name>]');
  return harnessAction(() => {
    releaseUnit(rootOf(values), unit, who(values));
    console.log(`released ${unit}`);
    return 0;
  });
}
