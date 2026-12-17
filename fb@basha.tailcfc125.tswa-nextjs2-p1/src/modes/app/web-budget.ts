import fs from 'node:fs';
import path from 'node:path';

import { justificationProblem } from '../../core/waivers/audit.js';
import type { WaiverEntry } from '../../core/waivers/types.js';
import { comparePixelState } from './web-pixel.js';
import { LOCAL_INK_MATCH_LIMIT } from './web-pixel-local.js';

/** Id of the waiver-ledger entry that must explain a pixel budget looser than the measured noise floor. */
export const WEB_PIXEL_BUDGET_WAIVER = 'web-pixel-budget';

/**
 * How many pixels of a screenshot may differ before a web-to-web state fails.
 *
 * Both sides of a web pair run in the same browser, so the original captured twice usually differs from itself by
 * exactly 0 px. The budget is derived from that measurement: the worst number of differing pixels between two captures of
 * the original, over every state. A clean original therefore gives a budget of 0 and any differing pixel in the port is
 * a real signal. The budget only ever tightens the judge's default thresholds; it never replaces them.
 */
export interface PixelBudget {
  /** Differing pixels allowed per state; `undefined` = no budget (only the default thresholds judge). */
  maxDiffPx?: number;
  source: 'noise-floor' | 'override' | 'default-thresholds';
  /** Noise pairs the floor was measured from (original against itself). */
  noisePairs?: number;
  /** Worst differing-pixel count between two captures of the original. */
  noiseWorstPx?: number;
  /** Why an override is looser than the measured floor (required, checked like every other waiver). */
  justification?: string;
  /**
   * The local ink-match limit (`web-pixel-local.ts`): the judge's 98.5 %, lowered only to the worst region the original shows
   * against itself, so a noisy original is not failed for its own noise. Absent = not measured, the default limit.
   */
  localInkMatch?: number;
}

export interface BudgetInput {
  /** Differing pixels of each original-vs-original comparison (one number per state and pair). Empty = not measured. */
  noiseDiffPx: number[];
  /** The explicit budget from `--max-diff-px` or the config. */
  override?: { maxDiffPx: number; justification?: string };
  /** `--tolerant`: no budget at all, the judge's default thresholds decide (the native replica rule). */
  tolerant?: boolean;
  /** Worst local ink match of each original-against-itself comparison (100 when no region). Empty = not measured. */
  noiseLocalInkMatch?: number[];
}

/**
 * Resolves the budget. Throws when an override is looser than what was measured (or, with no measurement, looser than 0)
 * and carries no acceptable justification: a hand-typed number must say why, in words the waiver audit accepts.
 */
export function resolvePixelBudget(i: BudgetInput): PixelBudget {
  if (i.tolerant) return { source: 'default-thresholds' };
  const localNoise = (i.noiseLocalInkMatch ?? []).filter((m) => m < LOCAL_INK_MATCH_LIMIT);
  const local = localNoise.length ? { localInkMatch: Math.min(...localNoise) } : {};
  const measured = i.noiseDiffPx.length > 0;
  const worst = measured ? Math.max(...i.noiseDiffPx) : undefined;
  if (measured && !Number.isFinite(worst)) {
    throw new Error(
      'the original differs from itself in size between two captures: the noise pair is unusable (capture it again)',
    );
  }
  if (i.override) {
    const n = i.override.maxDiffPx;
    if (!Number.isInteger(n) || n < 0) throw new Error(`pixel budget must be a whole number >= 0, got ${n}`);
    const floor = worst ?? 0;
    if (n > floor) {
      const problem = justificationProblem(i.override.justification);
      if (problem)
        throw new Error(
          `a pixel budget of ${n} px is looser than the ${measured ? `measured noise floor (${floor} px)` : 'strict default (0 px; no --noise pair given)'}: ${problem}. Give --justification "<why>" or the web-pixel-budget waiver in the config.`,
        );
      return {
        maxDiffPx: n,
        source: 'override',
        ...(measured ? { noisePairs: i.noiseDiffPx.length, noiseWorstPx: worst } : {}),
        justification: i.override.justification?.trim(),
        ...local,
      };
    }
    return {
      maxDiffPx: n,
      source: 'override',
      ...(measured ? { noisePairs: i.noiseDiffPx.length, noiseWorstPx: worst } : {}),
      ...local,
    };
  }
  if (measured)
    return {
      maxDiffPx: worst,
      source: 'noise-floor',
      noisePairs: i.noiseDiffPx.length,
      noiseWorstPx: worst,
      ...local,
    };
  return { source: 'default-thresholds' };
}

/** Differing pixels of every state present in both folders (original against itself). */
export function measurePixelNoise(a: string, b: string, device: string): number[] {
  const names = fs
    .readdirSync(a)
    .filter((f) => f.endsWith('.png'))
    .filter((f) => fs.existsSync(path.join(b, f)));
  if (names.length === 0) throw new Error(`noise pair ${a},${b}: no state has a .png in both folders`);
  return names.map((f) => {
    const px = comparePixelState(path.join(a, f), path.join(b, f), { device }).pixel.diffPx;
    return px < 0 ? Number.POSITIVE_INFINITY : px;
  });
}

/** Worst local ink match of every state present in both folders (original against itself): 100 when no region of 8 px or more differs. */
export function measurePixelNoiseLocal(a: string, b: string, device: string): number[] {
  const names = fs
    .readdirSync(a)
    .filter((f) => f.endsWith('.png'))
    .filter((f) => fs.existsSync(path.join(b, f)));
  return names.map(
    (f) => comparePixelState(path.join(a, f), path.join(b, f), { device }).local?.inkMatch ?? 100,
  );
}

/** The part of a project config a web pair reads: `web.pixelBudget` and the waiver ledger that explains it. */
export interface WebConfigFile {
  web?: { pixelBudget?: { maxDiffPx: number } };
  waivers?: WaiverEntry[];
}

/** Reads the override from a config file. The justification comes from the `web-pixel-budget` waiver entry. */
export function loadBudgetOverride(file: string): BudgetInput['override'] {
  const cfg = JSON.parse(fs.readFileSync(file, 'utf8')) as WebConfigFile;
  const n = cfg.web?.pixelBudget?.maxDiffPx;
  if (n === undefined) return undefined;
  const w = cfg.waivers?.find((x) => x.id === WEB_PIXEL_BUDGET_WAIVER);
  return { maxDiffPx: n, justification: w?.justification };
}
