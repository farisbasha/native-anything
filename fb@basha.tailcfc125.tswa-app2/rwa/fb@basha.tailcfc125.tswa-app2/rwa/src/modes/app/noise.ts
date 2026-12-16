import fs from 'node:fs';
import path from 'node:path';

import type { PNG } from 'pngjs';

import type { NativeAnyConfig, ScreenConfig } from '../../core/config.js';
import type { Thresholds } from '../../core/scoring.js';
import { readPng } from '../../core/util/png.js';
import { compareFrames, type Element, extractElements } from './comparators/frames.js';
import { comparePngs, type PixelOptions } from './comparators/pixel.js';

/**
 * Noise floor (app mode): how different the ORIGINAL app is from itself between captures of the
 * same state. A parity threshold tighter than this floor would fail a perfect port at random.
 *
 * Every original state is captured N times; all N(N-1)/2 pairs go through the same pixel and
 * frame comparators the judge uses. The worst pair per screen is the floor. Thresholds are then
 * derived per mode (light, dark, ...), see `deriveThresholds`.
 */

export const NOISE_FLOOR_SCHEMA = 'rewrite-anything/noise-floor@0';

export interface NoiseCapture {
  png: PNG;
  /** Labelled elements (already filtered), null when no hierarchy was captured. */
  elements: Element[] | null;
}

export interface NoisePair {
  a: number;
  b: number;
  inkMatch: number;
  largestClusterPx: number;
  /** Largest frame offset (pt) over matched elements; null without hierarchies. */
  frameDeltaPt: number | null;
  /** Elements present in one capture but not the other. */
  frameMissing: number | null;
}

export interface ScreenNoise {
  screen: string;
  captures: number;
  pairs: NoisePair[];
  worstInkMatch: number;
  worstClusterPx: number;
  worstFrameDeltaPt: number | null;
  frameMissing: number | null;
}

export interface NoiseSettings {
  /** Captures of each original state (default 3, minimum 2). */
  captures: number;
  /** Ink match (%) below which the original is too unstable to judge (default 95). */
  unstableInk: number;
  /** Safety margin (% ink) kept between the derived threshold and the measured floor (default 0.25). */
  inkMargin: number;
  /** Safety factor on the largest noise cluster (default 1.5). */
  clusterFactor: number;
}

export const DEFAULT_NOISE: NoiseSettings = {
  captures: 3,
  unstableInk: 95,
  inkMargin: 0.25,
  clusterFactor: 1.5,
};

export interface NoiseFloorResult {
  schema: typeof NOISE_FLOOR_SCHEMA;
  mode: string;
  measuredAt: string;
  captures: number;
  pairsPerScreen: number;
  settings: NoiseSettings;
  screens: ScreenNoise[];
  worstInkMatch: number;
  worstClusterPx: number;
  worstFrameDeltaPt: number | null;
  /** Screens whose original differs from itself by more than `unstableInk` allows. */
  unstable: string[];
  derived: DerivedThresholds;
}

export interface DerivedThresholds {
  thresholds: Thresholds;
  /** One line per threshold that moved, with the reason; empty when the defaults already clear the floor. */
  adjustments: string[];
  /** false when the floor could not be used (unstable screens, fewer than 2 captures). */
  usable: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** All pairs of captures of one state, compared with the production comparators. */
export function measureScreenNoise(
  screen: string,
  captures: NoiseCapture[],
  pixel: PixelOptions,
  framePt: number,
): ScreenNoise {
  if (captures.length < 2) throw new Error(`noise floor for "${screen}" needs at least 2 captures`);
  const pairs: NoisePair[] = [];
  for (let i = 0; i < captures.length; i++) {
    for (let j = i + 1; j < captures.length; j++) {
      const { result } = comparePngs(captures[i].png, captures[j].png, pixel);
      let frameDeltaPt: number | null = null;
      let frameMissing: number | null = null;
      const ea = captures[i].elements;
      const eb = captures[j].elements;
      if (ea && eb) {
        const f = compareFrames(ea, eb, framePt);
        // Everything matched counts, including the text-box rule's glyph/box differences, as the
        // original is compared with itself: any offset at all is noise.
        frameDeltaPt = Math.max(0, ...f.rows.map((r) => r.delta ?? 0));
        frameMissing = f.missing + f.extra.length;
      }
      pairs.push({
        a: i + 1,
        b: j + 1,
        inkMatch: result.inkMatch,
        largestClusterPx: result.largestClusterPx,
        frameDeltaPt,
        frameMissing,
      });
    }
  }
  const deltas = pairs.map((p) => p.frameDeltaPt).filter((d): d is number => d !== null);
  const missing = pairs.map((p) => p.frameMissing).filter((d): d is number => d !== null);
  return {
    screen,
    captures: captures.length,
    pairs,
    worstInkMatch: Math.min(...pairs.map((p) => p.inkMatch)),
    worstClusterPx: Math.max(...pairs.map((p) => p.largestClusterPx)),
    worstFrameDeltaPt: deltas.length ? Math.max(...deltas) : null,
    frameMissing: missing.length ? Math.max(...missing) : null,
  };
}

/**
 * Per-mode thresholds from the floor. Rules (documented in docs/trust.md):
 *  - Defaults are never tightened: they were calibrated on real ports, the floor only says how
 *    loose they MUST be. A flat original (100 % against itself) therefore changes nothing.
 *  - ink: threshold <= worst original-vs-original ink - margin.
 *  - cluster: threshold >= worst noise cluster x factor.
 *  - frames: threshold >= worst noise offset (rounded up to whole pt).
 *  - A screen whose original scores below `unstableInk` against itself is not judgeable: the
 *    thresholds are left at the defaults, `usable` is false and the screen is listed.
 */
export function deriveThresholds(
  base: Thresholds,
  screens: ScreenNoise[],
  settings: NoiseSettings = DEFAULT_NOISE,
): DerivedThresholds {
  const t = { ...base };
  const adjustments: string[] = [];
  if (screens.length === 0 || screens.some((s) => s.pairs.length === 0))
    return { thresholds: t, adjustments, usable: false };
  const unstable = screens.filter((s) => s.worstInkMatch < settings.unstableInk);
  if (unstable.length > 0) return { thresholds: t, adjustments, usable: false };

  const ink = Math.min(...screens.map((s) => s.worstInkMatch));
  const wantInk = round2(ink - settings.inkMargin);
  if (wantInk < t.inkMatch) {
    adjustments.push(
      `inkMatch ${t.inkMatch} -> ${wantInk}: the original scores ${ink}% against itself (margin ${settings.inkMargin})`,
    );
    t.inkMatch = wantInk;
    // "close" must stay below the pass line.
    if (t.closeInkMatch > t.inkMatch) t.closeInkMatch = round2(t.inkMatch - 2);
  }
  const cluster = Math.max(...screens.map((s) => s.worstClusterPx));
  const wantCluster = Math.ceil(cluster * settings.clusterFactor);
  if (wantCluster > t.maxClusterPx) {
    adjustments.push(
      `maxClusterPx ${t.maxClusterPx} -> ${wantCluster}: two captures of the original differ by a ${cluster} px² cluster`,
    );
    t.maxClusterPx = wantCluster;
  }
  const deltas = screens.map((s) => s.worstFrameDeltaPt).filter((d): d is number => d !== null);
  const frame = deltas.length ? Math.ceil(Math.max(...deltas)) : 0;
  if (frame > t.framePt) {
    adjustments.push(
      `framePt ${t.framePt} -> ${frame}: an element moves ${frame} pt between two captures of the original`,
    );
    t.framePt = frame;
  }
  return { thresholds: t, adjustments, usable: true };
}

export function summariseNoise(
  mode: string,
  screens: ScreenNoise[],
  base: Thresholds,
  settings: NoiseSettings = DEFAULT_NOISE,
  now: Date = new Date(),
): NoiseFloorResult {
  const deltas = screens.map((s) => s.worstFrameDeltaPt).filter((d): d is number => d !== null);
  return {
    schema: NOISE_FLOOR_SCHEMA,
    mode,
    measuredAt: now.toISOString(),
    captures: Math.min(...screens.map((s) => s.captures)),
    pairsPerScreen: Math.min(...screens.map((s) => s.pairs.length)),
    settings,
    screens,
    worstInkMatch: Math.min(...screens.map((s) => s.worstInkMatch)),
    worstClusterPx: Math.max(...screens.map((s) => s.worstClusterPx)),
    worstFrameDeltaPt: deltas.length ? Math.max(...deltas) : null,
    unstable: screens.filter((s) => s.worstInkMatch < settings.unstableInk).map((s) => s.screen),
    derived: deriveThresholds(base, screens, settings),
  };
}

/** The `noiseFloor` block of a parity report v0 for a measured floor. */
export function noiseFloorForReport(n: NoiseFloorResult): Record<string, unknown> {
  const unstable = n.unstable.length ? ` Unstable (mask the changing region): ${n.unstable.join(', ')}.` : '';
  return {
    status: 'measured',
    method: `Each original state captured ${n.captures} times; all ${n.pairsPerScreen} pair(s) per screen compared with the same pixel and frame comparators as the judge.`,
    mode: n.mode,
    runs: n.captures,
    captures: n.captures,
    pairs: n.pairsPerScreen,
    worstInkMatch: n.worstInkMatch,
    worstClusterPx: n.worstClusterPx,
    ...(n.worstFrameDeltaPt !== null ? { worstFrameDeltaPt: n.worstFrameDeltaPt } : {}),
    unstable: n.unstable,
    items: n.screens.map((s) => ({
      id: s.screen,
      worstInkMatch: s.worstInkMatch,
      worstClusterPx: s.worstClusterPx,
      worstFrameDeltaPt: s.worstFrameDeltaPt,
    })),
    thresholds: n.derived.thresholds,
    note: n.derived.usable
      ? n.derived.adjustments.length
        ? `Thresholds adjusted by the floor: ${n.derived.adjustments.join('; ')}.${unstable}`
        : `The defaults already clear the floor; thresholds unchanged.${unstable}`
      : `Floor not usable, default thresholds kept.${unstable}`,
  };
}

// ---------- files ----------

export const noiseDir = (cfg: NativeAnyConfig, mode: string = cfg.appearance) =>
  path.join(cfg.outDir, 'noise', mode);
export const noiseFile = (cfg: NativeAnyConfig, mode: string = cfg.appearance) =>
  path.join(noiseDir(cfg, mode), 'noise-floor.json');
const captureDir = (cfg: NativeAnyConfig, screen: ScreenConfig, n: number, mode: string = cfg.appearance) =>
  path.join(noiseDir(cfg, mode), screen.name, String(n).padStart(2, '0'));

/** Recorded captures of one screen: <out>/noise/<mode>/<screen>/<nn>/original.png (+ original-hierarchy.json). */
export function loadRecordedCaptures(
  cfg: NativeAnyConfig,
  screen: ScreenConfig,
  mode: string = cfg.appearance,
): NoiseCapture[] {
  const root = path.join(noiseDir(cfg, mode), screen.name);
  if (!fs.existsSync(root)) return [];
  const out: NoiseCapture[] = [];
  for (const d of fs.readdirSync(root).sort()) {
    const png = path.join(root, d, 'original.png');
    if (!fs.existsSync(png)) continue;
    const img = readPng(png);
    const hier = path.join(root, d, 'original-hierarchy.json');
    out.push({
      png: img,
      elements: fs.existsSync(hier)
        ? extractElements(JSON.parse(fs.readFileSync(hier, 'utf8')), {
            topPt: cfg.statusBarPt,
            bottomPt: img.height / cfg.scale - cfg.homeIndicatorPt,
            ignore: screen.ignoreLabels,
          })
        : null,
    });
  }
  return out;
}

export function pixelOptionsFor(cfg: NativeAnyConfig, screen: ScreenConfig): PixelOptions {
  return {
    scale: cfg.scale,
    topMaskPt: cfg.statusBarPt,
    bottomMaskPt: cfg.homeIndicatorPt,
    masks: screen.masks,
    flats: cfg.flats,
  };
}

export function noiseSettings(cfg: NativeAnyConfig): NoiseSettings {
  return { ...DEFAULT_NOISE, ...(cfg.noiseFloor ?? {}) };
}

export interface MeasureOptions {
  /** Capture the missing ones on the simulator. Set by the caller; offline runs pass undefined. */
  capture?: (screen: ScreenConfig, n: number, dir: string) => Promise<void>;
  captures?: number;
  mode?: string;
}

/**
 * Measures the floor for `screens`: uses the recorded captures on disk, takes the missing ones
 * through `opts.capture` (simulator) and throws when there are still fewer than 2 and no capture
 * function. Writes <out>/noise/<mode>/noise-floor.json.
 */
export async function measureNoiseFloor(
  cfg: NativeAnyConfig,
  screens: ScreenConfig[],
  opts: MeasureOptions = {},
): Promise<NoiseFloorResult> {
  const mode = opts.mode ?? cfg.appearance;
  const settings = { ...noiseSettings(cfg), ...(opts.captures ? { captures: opts.captures } : {}) };
  if (settings.captures < 2) throw new Error('--captures must be at least 2');
  const out: ScreenNoise[] = [];
  for (const screen of screens) {
    let have = fs.existsSync(path.join(noiseDir(cfg, mode), screen.name))
      ? fs.readdirSync(path.join(noiseDir(cfg, mode), screen.name)).length
      : 0;
    while (have < settings.captures && opts.capture) {
      have++;
      await opts.capture(screen, have, captureDir(cfg, screen, have, mode));
    }
    const caps = loadRecordedCaptures(cfg, screen, mode);
    if (caps.length < 2) {
      throw new Error(
        `no recorded captures for "${screen.name}" (have ${caps.length}, need 2+) in ${path.join(noiseDir(cfg, mode), screen.name)}. ` +
          'Run `rwa parity --noise-floor` with the simulator available to capture them, or copy recorded captures there.',
      );
    }
    out.push(measureScreenNoise(screen.name, caps, pixelOptionsFor(cfg, screen), cfg.thresholds.framePt));
  }
  const result = summariseNoise(mode, out, cfg.thresholds, settings);
  fs.mkdirSync(noiseDir(cfg, mode), { recursive: true });
  fs.writeFileSync(noiseFile(cfg, mode), `${JSON.stringify(result, null, 2)}\n`);
  return result;
}

export function readNoiseFloor(cfg: NativeAnyConfig, mode: string = cfg.appearance): NoiseFloorResult | null {
  const f = noiseFile(cfg, mode);
  if (!fs.existsSync(f)) return null;
  const n = JSON.parse(fs.readFileSync(f, 'utf8')) as NoiseFloorResult;
  return n.schema === NOISE_FLOOR_SCHEMA ? n : null;
}

/**
 * Applies a measured floor to the config thresholds (in place) and returns what moved. Does
 * nothing, and says so, when the floor is unusable. Threshold overrides written in the config
 * still win only when they are already looser than the derived value.
 */
export function applyNoiseFloor(cfg: NativeAnyConfig): string[] {
  const n = readNoiseFloor(cfg);
  if (!n?.derived.usable) return [];
  const d = n.derived.thresholds;
  cfg.thresholds = {
    ...cfg.thresholds,
    inkMatch: Math.min(cfg.thresholds.inkMatch, d.inkMatch),
    closeInkMatch: Math.min(cfg.thresholds.closeInkMatch, d.closeInkMatch),
    maxClusterPx: Math.max(cfg.thresholds.maxClusterPx, d.maxClusterPx),
    framePt: Math.max(cfg.thresholds.framePt, d.framePt),
  };
  return n.derived.adjustments;
}
