import fs from 'node:fs';
import path from 'node:path';
import type { PNG } from 'pngjs';
import { DEFAULT_THRESHOLDS, judge } from '../../core/scoring.js';
import type { PixelResult } from '../../core/types.js';
import { readPng, writePng } from '../../core/util/png.js';
import { comparePngs } from './comparators/pixel.js';
import { PROFILES } from './drivers/web/capture.js';
import { LOCAL_INK_MATCH_LIMIT, type LocalRegion, worstLocalRegion } from './web-pixel-local.js';

export interface WebPixelState {
  verdict: 'pass' | 'fail';
  /** One side has no screenshot of this state: it fails without having been judged. */
  notCaptured?: true;
  /** The port's page did not render while both sides were captured and the original loaded (StateSet.portNotLoaded). */
  notLoaded?: 'port';
  reasons: string[];
  pixel: Pick<
    PixelResult,
    'width' | 'height' | 'rawMatch' | 'inkMatch' | 'diffPx' | 'largestClusterPx' | 'surfaceClusterPx'
  >;
  /** The region where the most of the local ink differs (`worstLocalRegion`); absent when no pixel differs. */
  local?: LocalRegion;
}

/**
 * Replica (pixel) check for a web pair: both sides were captured by the same browser at the same viewport, so the
 * screenshots are comparable pixel by pixel. Same verdict rule as the native replica mode (ink match, largest diff
 * cluster, flat-surface colour); nothing is masked because a browser viewport has no status bar. Each region of differing pixels
 * is also held to the same ink-match limit locally (`web-pixel-local.ts`), so a changed word or a lost underline is not averaged away
 * over a whole page. A budget (`maxDiffPx`) only adds to this, it never switches it off; a noisy original lowers the local limit to
 * its own worst region (`localInkMatch`) and no further.
 */
export function comparePixelState(
  refPng: string,
  candPng: string,
  opts: { device: string; diffOut?: string; maxDiffPx?: number; localInkMatch?: number },
): WebPixelState {
  return comparePixelPngs(readPng(refPng), readPng(candPng), opts);
}

/** The same check on decoded images (the conformance kit plants its defects in memory). */
export function comparePixelPngs(
  a: PNG,
  b: PNG,
  opts: {
    device: string;
    diffOut?: string;
    maxDiffPx?: number;
    /** The local ink-match limit; default `LOCAL_INK_MATCH_LIMIT`. Lower only by what the original's own noise measured (`web-budget.ts`). */
    localInkMatch?: number;
  },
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
  const local = result.diffPx > 0 ? worstLocalRegion(a, b, diff, result.flats, profile.scale) : null;
  const limit = Math.min(LOCAL_INK_MATCH_LIMIT, opts.localInkMatch ?? LOCAL_INK_MATCH_LIMIT);
  if (ok && local && local.inkMatch < limit) {
    ok = false;
    const px = (n: number) => Math.round((n / profile.scale) * 10) / 10;
    reasons.push(
      `local ink match ${local.inkMatch}% < ${limit}% around (${px(local.box.x)}, ${px(local.box.y)}), ${px(local.box.w)} x ${px(local.box.h)} px: ${local.diffPx} px differ of ${local.inkPx} px of ink there (a changed word, a lost space or a missing line, small against the whole screen)`,
    );
  }
  return {
    verdict: ok ? 'pass' : 'fail',
    reasons,
    ...(local ? { local } : {}),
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
