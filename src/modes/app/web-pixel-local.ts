import type { PNG } from 'pngjs';
import { DEFAULT_THRESHOLDS } from '../../core/scoring.js';
import { hexToRgb } from '../../core/util/png.js';

/**
 * Local ink match of a web pair (internal: `comparePixelPngs` in web-pixel.ts is the only caller).
 *
 * The default ink-match limit (98.5 %) is a share of the ink of the whole screenshot, so a change that touches one label of a
 * busy page, 27 pixels among 20 000, stays far above it. The same allowance is applied here where the change is: the counted
 * diff pixels are grouped into regions (pixels within `gapCss` of each other), and each region is judged against the ink in its own
 * bounding box widened by `padCss`: 1.5 % of the local ink may differ, as 1.5 % of the whole screen may. Nothing is new except
 * where the existing limit is measured; a clean pair has no region.
 *
 * A region of fewer than `LOCAL_MIN_REGION_PX` counted pixels is a speck, not a changed element, and is left to the strict
 * budget: the default thresholds have always tolerated a few stray pixels (the help of `rwa web compare --pixel`) and still do.
 *
 * `gapCss` and `padCss` are 8 CSS px, half a line of 16 px text: a region is about a word and its neighbourhood, so the
 * glyph-edge pixels of a text node split differently (1 to 6 px, 0.9 to 1.2 % of the local ink in the recorded pairs) stay
 * inside the limit and a changed word, a lost space or a missing underline (13 to 98 %) do not. docs/trust/web-default-defects.md
 * lists both and what other values would do.
 */
export const LOCAL_REGION_GAP_CSS_PX = 8;
export const LOCAL_REGION_PAD_CSS_PX = 8;
/** Fewer counted pixels than this in one region are a speck, not a changed element (one thin glyph stem is about 8 px). */
export const LOCAL_MIN_REGION_PX = 8;

export interface LocalRegion {
  /** Counted diff pixels in the region. */
  diffPx: number;
  /** Pixels that are ink (not a flat surface colour) in either capture, inside the widened box. */
  inkPx: number;
  /** `100 - 100 * diffPx / inkPx`, two decimals, the same scale as the whole-screen ink match. */
  inkMatch: number;
  /** The widened bounding box, in device pixels. */
  box: { x: number; y: number; w: number; h: number };
}

/** The region with the lowest local ink match (the first of those equal) among regions of at least `LOCAL_MIN_REGION_PX` pixels, or null. */
export function worstLocalRegion(
  a: PNG,
  b: PNG,
  diff: PNG,
  flatHex: string[],
  scale: number,
  flatTolerance = 6,
): LocalRegion | null {
  const { width: w, height: h } = a;
  const gap = Math.max(1, Math.round(LOCAL_REGION_GAP_CSS_PX * scale));
  const pad = Math.round(LOCAL_REGION_PAD_CSS_PX * scale);
  const counted: number[] = [];
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (diff.data[i] === 255 && diff.data[i + 1] === 0 && diff.data[i + 2] === 0) counted.push(p);
  }
  if (counted.length === 0) return null;

  // union-find over counted pixels; a grid of `gap`-sized cells keeps neighbour lookups to 3 x 3 cells
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r) as number;
    let c = x;
    while (c !== r) {
      const n = parent.get(c) as number;
      parent.set(c, r);
      c = n;
    }
    return r;
  };
  const cells = new Map<string, number[]>();
  for (const p of counted) {
    parent.set(p, p);
    const key = `${Math.floor((p % w) / gap)},${Math.floor(p / w / gap)}`;
    const list = cells.get(key);
    if (list) list.push(p);
    else cells.set(key, [p]);
  }
  for (const p of counted) {
    const x = p % w;
    const y = Math.floor(p / w);
    const cx = Math.floor(x / gap);
    const cy = Math.floor(y / gap);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++)
        for (const q of cells.get(`${cx + dx},${cy + dy}`) ?? []) {
          if (Math.abs((q % w) - x) > gap || Math.abs(Math.floor(q / w) - y) > gap) continue;
          const ra = find(p);
          const rb = find(q);
          if (ra !== rb) parent.set(ra, rb);
        }
  }
  const boxes = new Map<number, { x0: number; y0: number; x1: number; y1: number; n: number }>();
  for (const p of counted) {
    const r = find(p);
    const x = p % w;
    const y = Math.floor(p / w);
    const g = boxes.get(r);
    if (!g) boxes.set(r, { x0: x, y0: y, x1: x, y1: y, n: 1 });
    else {
      g.x0 = Math.min(g.x0, x);
      g.y0 = Math.min(g.y0, y);
      g.x1 = Math.max(g.x1, x);
      g.y1 = Math.max(g.y1, y);
      g.n++;
    }
  }

  const flats = flatHex.map(hexToRgb);
  const isInk = (d: Buffer, i: number) =>
    !flats.some(
      ([r, g, bb]) =>
        Math.abs(d[i] - r) <= flatTolerance &&
        Math.abs(d[i + 1] - g) <= flatTolerance &&
        Math.abs(d[i + 2] - bb) <= flatTolerance,
    );
  let worst: LocalRegion | null = null;
  for (const g of [...boxes.values()].sort((p, q) => p.y0 - q.y0 || p.x0 - q.x0)) {
    if (g.n < LOCAL_MIN_REGION_PX) continue;
    const x0 = Math.max(0, g.x0 - pad);
    const x1 = Math.min(w - 1, g.x1 + pad);
    const y0 = Math.max(0, g.y0 - pad);
    const y1 = Math.min(h - 1, g.y1 + pad);
    let ink = 0;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const i = (y * w + x) * 4;
        if (isInk(a.data, i) || isInk(b.data, i)) ink++;
      }
    const inkMatch = Math.round((100 - (g.n / Math.max(1, ink)) * 100) * 100) / 100;
    if (!worst || inkMatch < worst.inkMatch)
      worst = { diffPx: g.n, inkPx: ink, inkMatch, box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
  }
  return worst;
}

/** The limit a region is judged against: the judge's own whole-screen ink match. */
export const LOCAL_INK_MATCH_LIMIT = DEFAULT_THRESHOLDS.inkMatch;
