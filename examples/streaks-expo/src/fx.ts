import { PixelRatio } from 'react-native';

const r = PixelRatio.get();

/** YGRoundValueToPixelGrid: half rounds up, 0.0001 px tolerance. */
const yoga = (px: number) => Math.floor(px + 0.5 + 1e-4);

/**
 * Yoga rounds every node's offset inside its parent to whole pixels (text nodes round down), so the rounding errors of nested
 * boxes add up; Flutter lays out in floats and paints at the exact position. `shift(chain)` is the dp translation that puts a
 * node where Flutter paints it. `chain` holds each ancestor's offset inside its parent in dp, outermost first (the list's side
 * padding, then the card's, ...). Pass `text` when the last entry is a text node.
 */
export function shift(chain: number[], text = false): number {
  const exact = chain.reduce((a, o) => a + o * r, 0);
  const rounded = chain.reduce((a, o, i) => a + (text && i === chain.length - 1 ? Math.floor(o * r + 1e-4) : yoga(o * r)), 0);
  return (exact - rounded) / r;
}

/** The shift of a child, given that its parent is already translated by `shift(parent)`. */
export function within(parent: number[], child: number[], text = false): number {
  return shift(parent.concat(child), text) - shift(parent);
}
