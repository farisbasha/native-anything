import type { Case, ComparatorKit, KitInput } from '../comparators/kit.js';
import { {{camel}}Comparator, type {{pascal}}Input } from './compare.js';

/**
 * Conformance kit for the {{title}} comparator: recorded inputs, planted defects, benign probes.
 * Rules (docs/contributing/comparator.md): inputs are RECORDED, edits are small and deterministic, magnitudes are
 * written down and never tuned to raise the catch rate, and every benign probe is a difference a faithful port has.
 */

/** TODO(comparator): load real recorded captures from the fixture folder instead of this toy list. */
export function load{{pascal}}Inputs(_fixtureDir: string): KitInput<{{pascal}}Input>[] {
  const labels = ['Today', 'New habit', 'Settings', 'Drink water'];
  return [{ id: 'toy', input: { ref: labels, cand: [...labels] } }];
}

const planted: Case<{{pascal}}Input>[] = [
  {
    id: 'item-dropped',
    title: 'An item of the original is missing in the port',
    magnitude: 'one item removed from the port',
    apply(i) {
      if (i.cand.length === 0) return null; // no suitable target: reported as not-applicable, never dropped silently
      const [gone] = i.cand.splice(Math.floor(i.cand.length / 2), 1);
      return `removed "${gone}"`;
    },
  },
];

const benign: Case<{{pascal}}Input>[] = [
  {
    id: 'benign-case',
    title: 'Same label in different case',
    magnitude: 'one label upper-cased',
    apply(i) {
      if (i.cand.length === 0) return null;
      i.cand[0] = i.cand[0].toUpperCase();
      return `upper-cased "${i.cand[0]}"`;
    },
  },
];

export function {{camel}}Kit(inputs: KitInput<{{pascal}}Input>[]): ComparatorKit<{{pascal}}Input> {
  return {
    comparator: {{camel}}Comparator,
    clean: inputs,
    planted,
    benign,
    clone: (i) => ({ ref: [...i.ref], cand: [...i.cand] }),
    limits: ['TODO(comparator): what the recorded inputs are (app, device, mode) and what they are not.'],
  };
}
