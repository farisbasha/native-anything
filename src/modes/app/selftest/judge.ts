import type { PNG } from 'pngjs';

import { judge, type Status, type Thresholds } from '../../../core/scoring.js';
import { colourChanges } from '../comparators/colour.js';
import { compareFrames, type Element } from '../comparators/frames.js';
import { comparePngs } from '../comparators/pixel.js';

/** What the production judge needs besides the two captures. */
export interface PairContext {
  scale: number;
  statusBarPt: number;
  homeIndicatorPt: number;
  flats: string[] | 'auto';
  thresholds: Thresholds;
  /** Edge band in px (judge option, 0 = off). */
  edgeBandPx?: number;
  edgeBandShape?: 'box' | 'cross';
  edgeMatchShare?: number;
  /** Count flat-to-flat swaps (judge option, off = the judge as before). */
  countFlatSwaps?: boolean;
}

/** The checks of the judge that can fire. */
export type Check = 'ink' | 'cluster' | 'surface' | 'frames-missing' | 'frames-off' | 'colour';

export interface PairEvaluation {
  status: Status;
  reasons: string[];
  inkMatch: number;
  largestClusterPx: number;
  fired: Check[];
}

/**
 * One judged pair, exactly as `rwa prove` judges it (same comparators, same `judge`), with the
 * element frames always checked so a selftest never depends on the "frames only after pixels pass"
 * shortcut. `nativeEls` null = no hierarchy for this capture (pixels only).
 */
export function judgePair(
  original: PNG,
  native: PNG,
  originalEls: Element[] | null,
  nativeEls: Element[] | null,
  ctx: PairContext,
  extraMasks?: { x: number; y: number; w: number; h: number }[],
): PairEvaluation {
  const pixelOpts = {
    scale: ctx.scale,
    topMaskPt: ctx.statusBarPt,
    bottomMaskPt: ctx.homeIndicatorPt,
    masks: extraMasks,
    flats: ctx.flats,
  };
  const { result: pixel } = comparePngs(original, native, {
    ...pixelOpts,
    edgeBandPx: ctx.edgeBandPx,
    edgeBandShape: ctx.edgeBandShape,
    edgeMatchShare: ctx.edgeMatchShare,
    countFlatSwaps: ctx.countFlatSwaps,
  });
  const frames =
    originalEls && nativeEls ? compareFrames(originalEls, nativeEls, ctx.thresholds.framePt) : null;
  const colours = colourChanges(
    original,
    native,
    originalEls,
    pixelOpts,
    ctx.thresholds.textColourDelta,
    ctx.thresholds.framePt,
  );
  const v = judge(pixel, frames, ctx.thresholds, undefined, colours);
  const fired: Check[] = [];
  if (pixel.inkMatch < ctx.thresholds.inkMatch) fired.push('ink');
  if (pixel.largestClusterPx > ctx.thresholds.maxClusterPx) fired.push('cluster');
  if ((pixel.surfaceClusterPx ?? 0) > ctx.thresholds.maxClusterPx) fired.push('surface');
  if (frames) {
    if (frames.missing > 0) fired.push('frames-missing');
    if (frames.rows.some((r) => r.status === 'off')) fired.push('frames-off');
  }
  if (colours.length > 0) fired.push('colour');
  return {
    status: v.status,
    reasons: v.reasons,
    inkMatch: pixel.inkMatch,
    largestClusterPx: pixel.largestClusterPx,
    fired,
  };
}
