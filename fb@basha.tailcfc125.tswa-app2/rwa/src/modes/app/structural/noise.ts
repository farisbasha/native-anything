import { type CompareOptions, compareTrees, DEFAULT_TOLERANCES, type Tolerances } from './compare.js';
import type { ElementTree } from './types.js';

export interface NoiseFloor {
  /** Items matched between the two runs. */
  matched: number;
  unmatched: number;
  /** Largest measured differences between two captures of the same app. */
  position: number;
  textSize: number;
  boxSize: number;
  color: number;
}

/** Same app, two captures. Everything that differs here is noise, not a defect. */
export function measureNoise(a: ElementTree, b: ElementTree, opts: CompareOptions = {}): NoiseFloor {
  const r = compareTrees(a, b, {
    ...opts,
    tolerances: { position: 0, textSize: 0, boxSize: 0, sizeSlack: 0, color: 0, typeScale: 0 },
  });
  return {
    matched: r.counts.matched,
    unmatched: r.counts.missing + r.counts.extra,
    position: r.worst.position,
    textSize: r.worst.textSize,
    boxSize: r.worst.boxSize,
    color: r.worst.color,
  };
}

export function mergeNoise(floors: NoiseFloor[]): NoiseFloor {
  return floors.reduce(
    (m, f) => ({
      matched: m.matched + f.matched,
      unmatched: m.unmatched + f.unmatched,
      position: Math.max(m.position, f.position),
      textSize: Math.max(m.textSize, f.textSize),
      boxSize: Math.max(m.boxSize, f.boxSize),
      color: Math.max(m.color, f.color),
    }),
    { matched: 0, unmatched: 0, position: 0, textSize: 0, boxSize: 0, color: 0 },
  );
}

/**
 * Tolerances for a web-vs-native comparison: never tighter than the documented platform floor
 * (text engines differ even on a perfect port), and never tighter than the measured same-app noise
 * on either side with a safety factor. Noise only ever widens a floor; it cannot be used to tighten
 * one so that a port passes.
 */
export function deriveTolerances(
  noise: NoiseFloor[],
  floor: Tolerances = DEFAULT_TOLERANCES,
  factor = 2,
): Tolerances {
  const n = mergeNoise(noise);
  return {
    ...floor,
    position: Math.max(floor.position, n.position * factor),
    textSize: Math.max(floor.textSize, n.textSize * factor),
    boxSize: Math.max(floor.boxSize, n.boxSize * factor),
    color: Math.max(floor.color, n.color * factor),
  };
}
