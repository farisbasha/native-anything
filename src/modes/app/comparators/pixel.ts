import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import type { Cluster, PixelResult, Rect } from '../../../core/types.js';
import { hexToRgb, rgbToHex } from '../../../core/util/png.js';

export type { Cluster, PixelResult, Rect } from '../../../core/types.js';

export interface PixelOptions {
  /** Pixels per point (3 on current iPhones). */
  scale: number;
  /** Status bar height masked at the top, in pt. */
  topMaskPt: number;
  /** Home indicator height masked at the bottom, in pt. */
  bottomMaskPt: number;
  /** Extra regions to ignore (dynamic text, clocks), in pt. */
  masks?: Rect[];
  /**
   * Flat surface colours (#RRGGBB) excluded from the ink score. `auto` picks every exact colour
   * that covers at least `autoFlatMinShare` (default 10 %) of the compared area in either image.
   */
  flats?: string[] | 'auto';
  /** pixelmatch threshold (OKLab HyAB distance, 0-1). */
  threshold?: number;
  /** Per-channel tolerance when matching a pixel to a flat colour. */
  flatTolerance?: number;
  autoFlatMinShare?: number;
  /** Diff pixels closer than this (px, Chebyshev) belong to the same cluster. */
  clusterGapPx?: number;
  /**
   * Edge band (px, default 0 = off, the judge as before). A counted diff pixel is excused when, within this many px
   * (Chebyshev) of it, the OTHER capture holds a pixel that matches it at the pixelmatch threshold, in both
   * directions. It is a 1-px position tolerance for glyph and shape edges, not a colour tolerance: a pixel whose
   * colour appears nowhere near it in the other capture is still counted. See docs/trust/aa-tolerance.md.
   */
  edgeBandPx?: number;
  /** `box` (default): every pixel within the band; `cross`: only the four axis neighbours (and the pixel itself) at each distance. */
  edgeBandShape?: 'box' | 'cross';
  /** Colour match for the band as a share of the pixelmatch threshold (default 1 = the same threshold). */
  edgeMatchShare?: number;
  /**
   * Flat swaps (default false = off, the judge as before). Also count a pixel that is one flat colour in one capture and
   * a different flat colour in the other (the two pixels more than `flatTolerance` apart), whatever pixelmatch's threshold
   * and anti-aliasing heuristic say (intended for surface edges that moved: card, hairline, background). Only adds
   * counted pixels, never removes one. Research option, not adopted: see
   * docs/trust/ink-consistency.md.
   */
  countFlatSwaps?: boolean;
}

export const PIXEL_DEFAULTS = {
  threshold: 0.1,
  flatTolerance: 6,
  autoFlatMinShare: 0.1,
  clusterGapPx: 2,
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** One byte per pixel, 1 = ignored (status bar, home indicator, declared masks). */
export function buildIgnoreMask(width: number, height: number, opts: PixelOptions): Uint8Array {
  const mask = new Uint8Array(width * height);
  const top = Math.round(opts.topMaskPt * opts.scale);
  const bottom = height - Math.round(opts.bottomMaskPt * opts.scale);
  for (let y = 0; y < height; y++) {
    if (y < top || y >= bottom) mask.fill(1, y * width, (y + 1) * width);
  }
  for (const r of opts.masks ?? []) {
    const x0 = Math.max(0, Math.floor(r.x * opts.scale));
    const y0 = Math.max(0, Math.floor(r.y * opts.scale));
    const x1 = Math.min(width, Math.ceil((r.x + r.w) * opts.scale));
    const y1 = Math.min(height, Math.ceil((r.y + r.h) * opts.scale));
    for (let y = y0; y < y1; y++) mask.fill(1, y * width + x0, y * width + x1);
  }
  return mask;
}

/** Exact colours covering at least `minShare` of the unmasked area of `img` (most common first). */
export function dominantColors(img: PNG, ignore: Uint8Array, minShare: number, max = 8): string[] {
  const counts = new Map<number, number>();
  let total = 0;
  for (let p = 0; p < ignore.length; p++) {
    if (ignore[p]) continue;
    const i = p * 4;
    const key = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
    counts.set(key, (counts.get(key) ?? 0) + 1);
    total++;
  }
  return [...counts.entries()]
    .filter(([, n]) => n / Math.max(1, total) >= minShare)
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([k]) => rgbToHex((k >> 16) & 255, (k >> 8) & 255, k & 255));
}

/**
 * The flats guard (docs/trust/ink-consistency.md, fix A): true when declared flats match no dominant colour of either
 * capture. A dominant colour covers at least `minShare` of the compared area; a flat matches it within `tol` per channel.
 * `auto` and an empty list are never a mismatch (the colours come from the captures, or no colour is excluded).
 * Stricter only: it can turn a pass into a config error, never the reverse.
 */
export function flatsMismatch(
  a: PNG,
  b: PNG,
  ignore: Uint8Array,
  flats: string[] | 'auto' | undefined,
  tol: number = PIXEL_DEFAULTS.flatTolerance,
  minShare: number = PIXEL_DEFAULTS.autoFlatMinShare,
): { mismatch: boolean; dominant: string[] } {
  if (flats === 'auto' || flats === undefined || flats.length === 0) return { mismatch: false, dominant: [] };
  const dominant = [
    ...new Set([...dominantColors(a, ignore, minShare), ...dominantColors(b, ignore, minShare)]),
  ];
  const dom = dominant.map(hexToRgb);
  const mismatch = !flats
    .map(hexToRgb)
    .some((f) => dom.some((d) => d.every((v, k) => Math.abs(v - f[k]) <= tol)));
  return { mismatch, dominant };
}

/**
 * Pixel match of two same-size screenshots: pixelmatch diff, masked scores, content and ink
 * scores, and clusters of counted diff pixels. Returns the diff image too.
 */
export function comparePngs(a: PNG, b: PNG, opts: PixelOptions): { result: PixelResult; diff: PNG } {
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(
      `screenshot sizes differ: ${a.width}x${a.height} vs ${b.width}x${b.height}. ` +
        'Capture both apps on the same simulator with simctl (Maestro screenshots are 1 px narrower).',
    );
  }
  const o = { ...PIXEL_DEFAULTS, ...opts };
  const { width: w, height: h } = a;
  const ignore = buildIgnoreMask(w, h, o);
  const unmasked = ignore.length - ignore.reduce((s, v) => s + v, 0);

  const raw = pixelmatch(a.data, b.data, null, w, h, { threshold: o.threshold });
  const diff = new PNG({ width: w, height: h });
  let masked = pixelmatch(a.data, b.data, diff.data, w, h, { threshold: o.threshold, ignoreMask: ignore });
  if ((o.edgeBandPx ?? 0) > 0)
    masked -= excuseEdgePixels(
      a,
      b,
      diff,
      o.edgeBandPx as number,
      o.threshold * (o.edgeMatchShare ?? 1),
      o.edgeBandShape ?? 'box',
    );

  const flatHex =
    o.flats === 'auto' || o.flats === undefined
      ? [
          ...new Set([
            ...dominantColors(a, ignore, o.autoFlatMinShare),
            ...dominantColors(b, ignore, o.autoFlatMinShare),
          ]),
        ]
      : o.flats.map((f) => rgbToHex(...hexToRgb(f)));
  const flats = flatHex.map(hexToRgb);
  const tol = o.flatTolerance;
  if (o.countFlatSwaps) masked += countFlatSwapPixels(a, b, diff, ignore, flats, tol);

  let content = 0;
  let ink = 0;
  const isInkAt = (d: Buffer, i: number) =>
    !flats.some(
      ([r, g, bb]) =>
        Math.abs(d[i] - r) <= tol && Math.abs(d[i + 1] - g) <= tol && Math.abs(d[i + 2] - bb) <= tol,
    );
  const isContentAt = (d: Buffer, i: number) => d[i] < 245 || d[i + 1] < 245 || d[i + 2] < 245;
  for (let p = 0; p < ignore.length; p++) {
    if (ignore[p]) continue;
    const i = p * 4;
    if (isContentAt(a.data, i) || isContentAt(b.data, i)) content++;
    if (isInkAt(a.data, i) || isInkAt(b.data, i)) ink++;
  }

  const guard = flatsMismatch(a, b, ignore, o.flats, tol, o.autoFlatMinShare);
  const clusters = findClusters(diff, ignore, o.clusterGapPx);
  const surface = surfaceClusters(a, b, ignore, tol, o.clusterGapPx);
  const result: PixelResult = {
    width: w,
    height: h,
    rawMatch: round2(100 - (raw / (w * h)) * 100),
    maskedMatch: round2(100 - (masked / Math.max(1, unmasked)) * 100),
    contentMatch: round2(100 - (masked / Math.max(1, content)) * 100),
    inkMatch: round2(100 - (masked / Math.max(1, ink)) * 100),
    diffPx: masked,
    contentPx: content,
    inkPx: ink,
    flats: flatHex,
    clusters: clusters.slice(0, 25),
    largestClusterPx: clusters[0]?.pixels ?? 0,
    surfaceClusterPx: surface[0]?.pixels ?? 0,
    ...(guard.mismatch ? { flatsMismatch: true as const, dominantColors: guard.dominant } : {}),
  };
  return { result, diff };
}

/** Index of the first flat within `tol` of the pixel at byte offset `i`, or -1. */
function flatIndex(d: Buffer, i: number, flats: [number, number, number][], tol: number): number {
  for (let k = 0; k < flats.length; k++) {
    const [r, g, bb] = flats[k];
    if (Math.abs(d[i] - r) <= tol && Math.abs(d[i + 1] - g) <= tol && Math.abs(d[i + 2] - bb) <= tol)
      return k;
  }
  return -1;
}

/**
 * Flat swaps: marks (red) and returns the number of unmasked pixels that are not counted yet and show one flat colour in
 * `a` and a different one in `b`, when the two pixels differ by more than `tol` on some channel. See `countFlatSwaps`.
 */
export function countFlatSwapPixels(
  a: PNG,
  b: PNG,
  diff: PNG,
  ignore: Uint8Array,
  flats: [number, number, number][],
  tol: number,
): number {
  let n = 0;
  for (let p = 0; p < ignore.length; p++) {
    if (ignore[p]) continue;
    const i = p * 4;
    if (diff.data[i] === 255 && diff.data[i + 1] === 0 && diff.data[i + 2] === 0) continue;
    const fa = flatIndex(a.data, i, flats, tol);
    if (fa < 0) continue;
    const fb = flatIndex(b.data, i, flats, tol);
    if (fb < 0 || fb === fa) continue;
    // the pixels themselves must differ by more than `tol`: two flats closer than 2 * tol have overlapping tolerance
    // boxes, and a 1-level difference across that border is not a swap
    const d = Math.max(
      Math.abs(a.data[i] - b.data[i]),
      Math.abs(a.data[i + 1] - b.data[i + 1]),
      Math.abs(a.data[i + 2] - b.data[i + 2]),
    );
    if (d <= tol) continue;
    diff.data[i] = 255;
    diff.data[i + 1] = 0;
    diff.data[i + 2] = 0;
    diff.data[i + 3] = 255;
    n++;
  }
  return n;
}

/** pixelmatch's colour distance (YIQ, opaque pixels), compared with its maximum `35215 * t^2`. */
function yiqDelta(d1: Buffer, i: number, d2: Buffer, j: number): number {
  const r1 = d1[i];
  const g1 = d1[i + 1];
  const b1 = d1[i + 2];
  const r2 = d2[j];
  const g2 = d2[j + 1];
  const b2 = d2[j + 2];
  const dy = (r1 - r2) * 0.29889531 + (g1 - g2) * 0.58662247 + (b1 - b2) * 0.11448223;
  const di = (r1 - r2) * 0.59597799 - (g1 - g2) * 0.2741761 - (b1 - b2) * 0.32180189;
  const dq = (r1 - r2) * 0.21147017 - (g1 - g2) * 0.52261711 + (b1 - b2) * 0.31114694;
  return 0.5053 * dy * dy + 0.299 * di * di + 0.1957 * dq * dq;
}

/**
 * Edge band: recolours (orange) the counted diff pixels that are excused and returns how many. A counted pixel is
 * excused when `b` has a pixel within `r` px that matches `a` here AND `a` has a pixel within `r` px that matches
 * `b` here. A shifted, heavier or lighter glyph edge passes; a missing, recoloured or misplaced element does not.
 */
export function excuseEdgePixels(
  a: PNG,
  b: PNG,
  diff: PNG,
  r: number,
  threshold: number,
  shape: 'box' | 'cross' = 'box',
): number {
  const { width: w, height: h } = a;
  const maxD = 35215 * threshold * threshold;
  const hits: number[] = [];
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (!(diff.data[i] === 255 && diff.data[i + 1] === 0 && diff.data[i + 2] === 0)) continue;
    const x = p % w;
    const y = (p - x) / w;
    let ab = false;
    let ba = false;
    for (let dy = -r; dy <= r && !(ab && ba); dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= h) continue;
      for (let dx = -r; dx <= r; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= w) continue;
        if (shape === 'cross' && dx !== 0 && dy !== 0) continue;
        const j = (yy * w + xx) * 4;
        if (!ab && yiqDelta(a.data, i, b.data, j) <= maxD) ab = true;
        if (!ba && yiqDelta(b.data, i, a.data, j) <= maxD) ba = true;
      }
    }
    if (ab && ba) hits.push(p);
  }
  for (const p of hits) diff.data[p * 4 + 1] = 165;
  return hits.length;
}

/** True when every pixel within `r` px of (x, y) is within `t` of the centre pixel on all channels. */
function uniformAround(img: PNG, x: number, y: number, r: number, t: number): boolean {
  const w = img.width;
  const c = (y * w + x) * 4;
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const j = ((y + dy) * w + x + dx) * 4;
      if (
        Math.abs(img.data[j] - img.data[c]) > t ||
        Math.abs(img.data[j + 1] - img.data[c + 1]) > t ||
        Math.abs(img.data[j + 2] - img.data[c + 2]) > t
      )
        return false;
    }
  return true;
}

/**
 * Flat-surface colour check. A pixel counts when both captures are uniform around it (a 5x5
 * neighbourhood within 2 levels: a background, card or fill, never text or an edge) and still differ
 * by more than `tol` on some channel. Clusters of those pixels are a surface painted the wrong colour.
 * Deliberately blind to differences of `tol` levels or less (6 by default): those are invisible.
 */
export function surfaceClusters(a: PNG, b: PNG, ignore: Uint8Array, tol: number, gap: number): Cluster[] {
  const { width: w, height: h } = a;
  const mark = new PNG({ width: w, height: h });
  for (let p = 0; p < w * h; p++) mark.data[p * 4 + 3] = 255;
  const r = 2;
  let any = false;
  for (let y = r; y < h - r; y++)
    for (let x = r; x < w - r; x++) {
      const p = y * w + x;
      if (ignore[p]) continue;
      const i = p * 4;
      if (
        Math.max(
          Math.abs(a.data[i] - b.data[i]),
          Math.abs(a.data[i + 1] - b.data[i + 1]),
          Math.abs(a.data[i + 2] - b.data[i + 2]),
        ) <= tol
      )
        continue;
      if (uniformAround(a, x, y, r, 2) && uniformAround(b, x, y, r, 2)) {
        mark.data[i] = 255;
        any = true;
      }
    }
  return any ? findClusters(mark, ignore, gap) : [];
}

/** Counted diff pixels are drawn pure red by pixelmatch (anti-aliasing is yellow and not counted). */
function isRed(diff: PNG, p: number): boolean {
  const i = p * 4;
  return diff.data[i] === 255 && diff.data[i + 1] === 0 && diff.data[i + 2] === 0;
}

/**
 * Solid diff pixels: counted pixels whose whole 3x3 neighbourhood is counted too. A sub-point
 * shift of an edge leaves a 1-2 px sliver that erodes away; a missing, recoloured or misplaced
 * element leaves a solid blob that survives. Clusters are built from these.
 */
export function solidDiff(diff: PNG, ignore: Uint8Array): Uint8Array {
  const { width: w, height: h } = diff;
  const red = new Uint8Array(w * h);
  for (let p = 0; p < red.length; p++) red[p] = !ignore[p] && isRed(diff, p) ? 1 : 0;
  const solid = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      if (!red[p]) continue;
      let all = true;
      for (let dy = -1; dy <= 1 && all; dy++)
        for (let dx = -1; dx <= 1; dx++) if (!red[p + dy * w + dx]) all = false;
      if (all) solid[p] = 1;
    }
  }
  return solid;
}

/** Groups solid diff pixels that are within `gap` px of each other (union-find). */
export function findClusters(diff: PNG, ignore: Uint8Array, gap: number): Cluster[] {
  const { width: w, height: h } = diff;
  const solid = solidDiff(diff, ignore);
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    let c = x;
    while (c !== r) {
      const n = parent.get(c)!;
      parent.set(c, r);
      c = n;
    }
    return r;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!solid[p]) continue;
      parent.set(p, p);
      // look back at already-visited neighbours within `gap`
      for (let dy = -gap; dy <= 0; dy++) {
        const yy = y + dy;
        if (yy < 0) continue;
        for (let dx = -gap; dx <= gap; dx++) {
          if (dy === 0 && dx >= 0) break;
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const q = yy * w + xx;
          if (parent.has(q)) union(p, q);
        }
      }
    }
  }
  const boxes = new Map<number, Cluster>();
  for (const p of parent.keys()) {
    const r = find(p);
    const x = p % w;
    const y = Math.floor(p / w);
    const c = boxes.get(r);
    if (!c) {
      boxes.set(r, { x, y, w: 1, h: 1, pixels: 1 });
    } else {
      const x1 = Math.max(c.x + c.w, x + 1);
      const y1 = Math.max(c.y + c.h, y + 1);
      c.x = Math.min(c.x, x);
      c.y = Math.min(c.y, y);
      c.w = x1 - c.x;
      c.h = y1 - c.y;
      c.pixels++;
    }
  }
  return [...boxes.values()].sort((a, b) => b.pixels - a.pixels);
}

/**
 * Best (dx, dy) in px that moves region `r` (px) of `b` onto `a`: tells the agent which way an
 * element is off and by how much. Positive dx = the native element sits to the right.
 */
export function bestOffset(a: PNG, b: PNG, r: { x: number; y: number; w: number; h: number }, range = 8) {
  const x0 = Math.max(range, r.x);
  const y0 = Math.max(range, r.y);
  const x1 = Math.min(a.width - range, r.x + Math.min(r.w, 480));
  const y1 = Math.min(a.height - range, r.y + Math.min(r.h, 480));
  let best = { dx: 0, dy: 0, score: Number.POSITIVE_INFINITY, base: 0 };
  for (let dy = -range; dy <= range; dy++) {
    for (let dx = -range; dx <= range; dx++) {
      let s = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * a.width + x) * 4;
          const j = ((y + dy) * b.width + x + dx) * 4;
          s +=
            Math.abs(a.data[i] - b.data[j]) +
            Math.abs(a.data[i + 1] - b.data[j + 1]) +
            Math.abs(a.data[i + 2] - b.data[j + 2]);
        }
      }
      if (dx === 0 && dy === 0) best.base = s;
      if (s < best.score) best = { ...best, dx, dy, score: s };
    }
  }
  return { dx: best.dx, dy: best.dy, improvement: best.base === 0 ? 0 : round2(1 - best.score / best.base) };
}
