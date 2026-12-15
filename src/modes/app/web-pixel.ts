import fs from 'node:fs';
import path from 'node:path';

import { DEFAULT_THRESHOLDS, judge } from '../../core/scoring.js';
import type { PixelResult } from '../../core/types.js';
import { readPng, writePng } from '../../core/util/png.js';
import type { PNG } from 'pngjs';
import { comparePngs } from './comparators/pixel.js';
import { PROFILES } from './drivers/web/capture.js';

export interface WebPixelState {
  verdict: 'pass' | 'fail';
  reasons: string[];
  pixel: Pick<
    PixelResult,
    'width' | 'height' | 'rawMatch' | 'inkMatch' | 'diffPx' | 'largestClusterPx' | 'surfaceClusterPx'
  >;
}

/**
 * Replica (pixel) check for a web pair: both sides were captured by the same browser at the same viewport, so the
 * screenshots are comparable pixel by pixel. Same verdict rule as the native replica mode (ink match, largest diff
 * cluster, flat-surface colour); nothing is masked because a browser viewport has no status bar.
 */
export function comparePixelState(
  refPng: string,
  candPng: string,
  opts: { device: string; diffOut?: string; maxDiffPx?: number },
): WebPixelState {
  return comparePixelPngs(readPng(refPng), readPng(candPng), opts);
}

/** The same check on decoded images (the conformance kit plants its defects in memory). */
export function comparePixelPngs(
  a: PNG,
  b: PNG,
  opts: { device: string; diffOut?: string; maxDiffPx?: number },
): WebPixelState {
  const profile = PROFILES[opts.device];
  if (!profile)
    throw new Error(`unknown device "${opts.device}". Known: ${Object.keys(PROFILES).join(', ')}`);
  if (a.width !== b.width || a.height !== b.height)
    return {
      verdict: 'fail',
      reasons: [`screenshot sizes differ: ${a.width}x${a.height} vs ${b.width}x${b.height}`],
      pixel: {
        width: a.width,
        height: a.height,
        rawMatch: 0,
        inkMatch: 0,
        diffPx: -1,
        largestClusterPx: -1,
        surfaceClusterPx: -1,
      },
    };
  const { result, diff } = comparePngs(a, b, {
    scale: profile.scale,
    topMaskPt: 0,
    bottomMaskPt: 0,
    flats: 'auto',
  });
  if (opts.diffOut) {
    fs.mkdirSync(path.dirname(opts.diffOut), { recursive: true });
    writePng(opts.diffOut, diff);
  }
  // `candidate` is "pixels pass, element frames not checked": frames are a native-side check, the structural compare covers them here.
  const v = judge(result, null, DEFAULT_THRESHOLDS);
  let ok = v.status === 'pass' || v.status === 'candidate';
  const reasons = ok ? [] : [...v.reasons];
  // Same browser on both sides: a noise run of the original against itself is usually exactly 0 px, so a strict budget is meaningful.
  if (ok && opts.maxDiffPx !== undefined && result.diffPx > opts.maxDiffPx) {
    ok = false;
    reasons.push(`${result.diffPx} px differ, more than the budget of ${opts.maxDiffPx} px`);
  }
  return {
    verdict: ok ? 'pass' : 'fail',
    reasons,
    pixel: {
      width: result.width,
      height: result.height,
      rawMatch: result.rawMatch,
      inkMatch: result.inkMatch,
      diffPx: result.diffPx,
      largestClusterPx: result.largestClusterPx,
      surfaceClusterPx: result.surfaceClusterPx,
    },
  };
}
