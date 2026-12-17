/**
 * Where a failed pixel check's counted pixels are: which labelled elements hold them. Reporting only: the judge adds the
 * names to the reason line (`ink match 98.2% < 98.5%, mostly in "Today" (71 %)`); no verdict reads them.
 *
 * Rule: every counted pixel goes to the innermost (smallest) element box of the original that contains it, or, outside all
 * of them, to the innermost box of the port. An element is named when it holds at least 10 % of the check's counted pixels;
 * at most 3 names, largest share first; boxes with the same label count as one name. For the ink check the counted pixels
 * are pixelmatch's counted diff pixels, for the largest cluster those inside its box, for the flat-surface check the pixels
 * inside the largest surface cluster's box whose colour differs by more than the flat tolerance. The rule was written
 * before the 17 Dec defect runs were re-judged with it; the same-label merge and the wording were settled while replaying
 * them (docs: the pull request that added this file).
 */
import type { PNG } from 'pngjs';

import type { Cluster, DiffSpot, DiffWhere, Element, Rect } from '../../../core/types.js';
import {
  buildIgnoreMask,
  PIXEL_DEFAULTS,
  type PixelOptions,
  type PixelResult,
  surfaceClusters,
} from './pixel.js';

/** Smallest share (0-1) of the counted pixels an element must hold to be named. */
export const MIN_SHARE = 0.1;
/** Most names in one reason. */
export const MAX_NAMES = 3;

/** Per pixel: index of the innermost element box (px) that contains it, -1 for none. */
function boxMap(w: number, h: number, els: Element[], scale: number): Int32Array {
  const map = new Int32Array(w * h).fill(-1);
  const order = els.map((e, i) => ({ e, i })).sort((p, q) => q.e.w * q.e.h - p.e.w * p.e.h);
  for (const { e, i } of order) {
    const x0 = Math.max(0, Math.floor(e.x * scale));
    const y0 = Math.max(0, Math.floor(e.y * scale));
    const x1 = Math.min(w, Math.ceil((e.x + e.w) * scale));
    const y1 = Math.min(h, Math.ceil((e.y + e.h) * scale));
    for (let y = y0; y < y1; y++) map.fill(i, y * w + x0, y * w + x1);
  }
  return map;
}

function iou(a: Element, b: Element): number {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const inter = ix * iy;
  const union = a.w * a.h + b.w * b.h - inter;
  return union <= 0 ? 0 : inter / union;
}

/** The port's label in the place of `e`, when the port has a different one there (and not the same one). */
function portLabel(e: Element, port: Element[]): string | undefined {
  const near = port.filter((p) => iou(e, p) >= 0.5).sort((p, q) => iou(e, q) - iou(e, p));
  if (near.length === 0 || near.some((p) => p.label === e.label)) return undefined;
  return near[0].label;
}

/** Counted pixels by element, for the pixels `counted` accepts inside `box` (px, default the whole capture). */
export function attribute(
  w: number,
  h: number,
  counted: (p: number) => boolean,
  original: Element[],
  port: Element[],
  scale: number,
  box?: Rect,
): DiffSpot[] {
  const om = boxMap(w, h, original, scale);
  const pm = boxMap(w, h, port, scale);
  const byOrig = new Map<number, number>();
  const byPort = new Map<number, number>();
  let total = 0;
  const x0 = Math.max(0, box?.x ?? 0);
  const y0 = Math.max(0, box?.y ?? 0);
  const x1 = Math.min(w, box ? box.x + box.w : w);
  const y1 = Math.min(h, box ? box.y + box.h : h);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const p = y * w + x;
      if (!counted(p)) continue;
      total++;
      if (om[p] >= 0) byOrig.set(om[p], (byOrig.get(om[p]) ?? 0) + 1);
      else if (pm[p] >= 0) byPort.set(pm[p], (byPort.get(pm[p]) ?? 0) + 1);
    }
  if (total === 0) return [];
  // boxes with the same name (a button and its text, both "Edit") are one name
  const named = new Map<string, Omit<DiffSpot, 'share'> & { n: number }>();
  const add = (s: Omit<DiffSpot, 'share'>, n: number) => {
    const k = JSON.stringify([s.side ?? '', s.label, s.port ?? '']);
    const had = named.get(k);
    if (had) had.n += n;
    else named.set(k, { ...s, n });
  };
  for (const [i, n] of byOrig) {
    const pl = portLabel(original[i], port);
    add({ label: original[i].label, ...(pl ? { port: pl } : {}) }, n);
  }
  for (const [i, n] of byPort) add({ label: port[i].label, side: 'port' }, n);
  const spots = [...named.values()].map((s) => ({ ...s, share: Math.round((100 * s.n) / total) }));
  return spots
    .filter((s) => s.n / total >= MIN_SHARE)
    .sort((p, q) => q.n - p.n)
    .slice(0, MAX_NAMES)
    .map(({ n: _n, ...s }) => ({
      label: s.label,
      share: s.share,
      ...(s.port ? { port: s.port } : {}),
      ...(s.side ? { side: s.side } : {}),
    }));
}

const isRed = (d: Buffer, p: number) => d[p * 4] === 255 && d[p * 4 + 1] === 0 && d[p * 4 + 2] === 0;

/** Counted (red) diff pixels by element, over the whole capture or one box (px). */
export function spotsIn(
  diff: PNG,
  ignore: Uint8Array,
  original: Element[],
  port: Element[],
  scale: number,
  box?: Rect,
): DiffSpot[] {
  return attribute(
    diff.width,
    diff.height,
    (p) => !ignore[p] && isRed(diff.data, p),
    original,
    port,
    scale,
    box,
  );
}

export interface WhereInput {
  a: PNG;
  b: PNG;
  diff: PNG;
  pixel: PixelResult;
  opts: PixelOptions;
  /** Labelled elements of the original (pt); empty or null = nothing to name. */
  original: Element[] | null;
  /** Labelled elements of the port (pt), when they were read. */
  port?: Element[] | null;
}

/** Names for each failed pixel check (ink, largest cluster, surface); `{}` when no pixel check failed or there are no elements. */
export function diffWhere(input: WhereInput, t: { inkMatch: number; maxClusterPx: number }): DiffWhere {
  const { a, b, diff, pixel, opts } = input;
  const original = input.original ?? [];
  const port = input.port ?? [];
  if (pixel.flatsMismatch || (original.length === 0 && port.length === 0)) return {};
  const ignore = buildIgnoreMask(diff.width, diff.height, opts);
  const out: DiffWhere = {};
  if (pixel.inkMatch < t.inkMatch) out.ink = spotsIn(diff, ignore, original, port, opts.scale);
  if (pixel.largestClusterPx > t.maxClusterPx && pixel.clusters[0])
    out.cluster = spotsIn(diff, ignore, original, port, opts.scale, pixel.clusters[0]);
  if ((pixel.surfaceClusterPx ?? 0) > t.maxClusterPx) {
    const tol = opts.flatTolerance ?? PIXEL_DEFAULTS.flatTolerance;
    const gap = opts.clusterGapPx ?? PIXEL_DEFAULTS.clusterGapPx;
    const c: Cluster | undefined = surfaceClusters(a, b, ignore, tol, gap)[0];
    const differs = (p: number) => {
      const i = p * 4;
      return (
        Math.abs(a.data[i] - b.data[i]) > tol ||
        Math.abs(a.data[i + 1] - b.data[i + 1]) > tol ||
        Math.abs(a.data[i + 2] - b.data[i + 2]) > tol
      );
    };
    out.surface = c
      ? attribute(diff.width, diff.height, (p) => !ignore[p] && differs(p), original, port, opts.scale, c)
      : [];
  }
  return out;
}
