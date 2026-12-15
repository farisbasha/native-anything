import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

import { hexToRgb, rgbToHex } from '../../../core/util/png.js';

/** A rectangle in points (pt). Multiply by the screen scale for pixels. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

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
}

export interface Cluster {
  /** Bounding box in px. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Solid diff pixels in the cluster (px²); edge slivers from sub-point shifts are not counted. */
  pixels: number;
}

export interface PixelResult {
  width: number;
  height: number;
  /** % of all pixels that match (lenient, shown for reference only). */
  rawMatch: number;
  /** % of unmasked pixels that match. */
  maskedMatch: number;
  /** % match over pixels that are not near-white in either image. */
  contentMatch: number;
  /** % match over pixels that are not a flat surface colour in either image (the honest score). */
  inkMatch: number;
  diffPx: number;
  contentPx: number;
  inkPx: number;
  flats: string[];
  /** Largest clusters first (at most 25). */
  clusters: Cluster[];
  largestClusterPx: number;
  /**
   * Largest solid area (px²) of FLAT surface (both captures uniform around the pixel) whose colour
   * differs by more than `flatTolerance` per channel. pixelmatch forgives colour deltas under its
   * threshold, so a whole background in the wrong shade would otherwise pass. 0 on a good port.
   */
  surfaceClusterPx: number;
}

const DEFAULTS = {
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
 * Pixel parity of two same-size screenshots: pixelmatch diff, masked scores, content and ink
 * scores, and clusters of counted diff pixels. Returns the diff image too.
 */
export function comparePngs(a: PNG, b: PNG, opts: PixelOptions): { result: PixelResult; diff: PNG } {
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(
      `screenshot sizes differ: ${a.width}x${a.height} vs ${b.width}x${b.height}. ` +
        'Capture both apps on the same simulator with simctl (Maestro screenshots are 1 px narrower).',
    );
  }
  const o = { ...DEFAULTS, ...opts };
  const { width: w, height: h } = a;
  const ignore = buildIgnoreMask(w, h, o);
  const unmasked = ignore.length - ignore.reduce((s, v) => s + v, 0);

  const raw = pixelmatch(a.data, b.data, null, w, h, { threshold: o.threshold });
  const diff = new PNG({ width: w, height: h });
  const masked = pixelmatch(a.data, b.data, diff.data, w, h, { threshold: o.threshold, ignoreMask: ignore });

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
  };
  return { result, diff };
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
