/**
 * Text and icon colour per element. The ink score counts pixels over the whole screen, so a small glyph painted in another
 * colour (a 14 dp letter in the muted grey instead of the text colour, #469) changes well under 1 % of the ink and passes.
 * This check looks at each labelled leaf element of the original on its own and fails when the colour of its solid ink is
 * found nowhere near in the port (more than `textColourDelta` levels on some channel, median over the element's stroke
 * cores; `elementColours`). Measured noise and catches: docs/trust/text-colour.md.
 */
import type { PNG } from 'pngjs';

import type { ColourChange, Element } from '../../../core/types.js';
import { buildIgnoreMask, type PixelOptions } from './pixel.js';

export type { ColourChange } from '../../../core/types.js';

/** A pixel is ink of an element when it is more than this many levels from the box's background on some channel. */
const INK_LEVELS = 24;
/** An ink pixel is solid (a stroke core, never an anti-aliased edge) when its 8 neighbours are within this many levels of it. */
const SOLID_LEVELS = 16;
/** Fewer solid ink pixels than this in the original: the element has no colour to compare. */
const MIN_CORE_PX = 5;
/** The port's pixel may sit this many px away (a sub-point shift or another rasteriser), in any direction. */
const REACH_PX = 1;

const hex = (c: number[]) => `#${c.map((v) => v.toString(16).padStart(2, '0').toUpperCase()).join('')}`;

/** Elements with no other element strictly inside them (texts, icons; never the card around them). */
export function leafElements(els: Element[]): Element[] {
  const inside = (p: Element, q: Element) =>
    q !== p &&
    q.x >= p.x &&
    q.y >= p.y &&
    q.x + q.w <= p.x + p.w &&
    q.y + q.h <= p.y + p.h &&
    q.w * q.h < p.w * p.h;
  return els.filter((p) => !els.some((q) => inside(p, q)));
}

const maxDiff = (d1: Buffer, i: number, d2: Buffer, j: number) =>
  Math.max(Math.abs(d1[i] - d2[j]), Math.abs(d1[i + 1] - d2[j + 1]), Math.abs(d1[i + 2] - d2[j + 2]));

const median = (v: number[]) => {
  const s = [...v].sort((p, q) => p - q);
  return s[s.length >> 1];
};

/**
 * Ink colour of every leaf element of the original (pt boxes), compared with the port, worst first. The solid ink pixels
 * (stroke cores) of the original are found in its box: farther than INK_LEVELS from the most common colour of the box's
 * edge (its background), with all
 * 8 neighbours within SOLID_LEVELS. For each, the closest colour among the port's pixels within REACH_PX px is taken, with
 * the whole element moved by the offset (up to `shiftPt`, the frame tolerance) that matches best; the element's difference
 * is the median of those distances (largest channel). A recoloured glyph keeps no core colour
 * anywhere near; the same glyph a pixel off, thinner, heavier or anti-aliased another way does.
 */
export function elementColours(
  a: PNG,
  b: PNG,
  els: Element[],
  opts: PixelOptions,
  shiftPt = 2,
): ColourChange[] {
  const { width: w, height: h } = a;
  const s = opts.scale;
  const shift = Math.ceil(shiftPt * s);
  const ignore = buildIgnoreMask(w, h, opts);
  const out: ColourChange[] = [];
  for (const e of leafElements(els)) {
    const x0 = Math.max(1, Math.floor(e.x * s));
    const y0 = Math.max(1, Math.floor(e.y * s));
    const x1 = Math.min(w - 1, Math.ceil((e.x + e.w) * s));
    const y1 = Math.min(h - 1, Math.ceil((e.y + e.h) * s));
    if (x1 <= x0 || y1 <= y0) continue;
    // the background is the most common colour on the box's edge (a tight box of a bold glyph holds more ink than
    // background inside, never on its rim)
    const counts = new Map<number, number>();
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        if (y !== y0 && y !== y1 - 1 && x !== x0 && x !== x1 - 1) continue;
        if (ignore[y * w + x]) continue;
        const i = (y * w + x) * 4;
        const k = (a.data[i] << 16) | (a.data[i + 1] << 8) | a.data[i + 2];
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
    if (counts.size === 0) continue;
    let bgKey = 0;
    let best = -1;
    for (const [k, n] of counts)
      if (n > best) {
        best = n;
        bgKey = k;
      }
    const bg = [(bgKey >> 16) & 255, (bgKey >> 8) & 255, bgKey & 255];
    // the original's stroke cores
    const cores: number[] = [];
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const p = y * w + x;
        if (ignore[p]) continue;
        const i = p * 4;
        if (Math.max(...[0, 1, 2].map((k) => Math.abs(a.data[i + k] - bg[k]))) <= INK_LEVELS) continue;
        let solid = true;
        for (let dy = -1; dy <= 1 && solid; dy++)
          for (let dx = -1; dx <= 1; dx++)
            if (maxDiff(a.data, i, a.data, ((y + dy) * w + x + dx) * 4) > SOLID_LEVELS) {
              solid = false;
              break;
            }
        if (solid) cores.push(p);
      }
    if (cores.length < MIN_CORE_PX) continue;
    // closest port colour within REACH_PX of each core, with the whole element moved by (ox, oy)
    const nearest = (ox: number, oy: number) => {
      const d = new Array<number>(cores.length);
      const at = new Array<number>(cores.length);
      for (let n = 0; n < cores.length; n++) {
        const p = cores[n];
        const x = (p % w) + ox;
        const y = Math.floor(p / w) + oy;
        let near = 256;
        let nj = -1;
        for (let dy = -REACH_PX; dy <= REACH_PX; dy++)
          for (let dx = -REACH_PX; dx <= REACH_PX; dx++) {
            const yy = y + dy;
            const xx = x + dx;
            if (yy < 0 || yy >= h || xx < 0 || xx >= w) continue;
            const j = (yy * w + xx) * 4;
            const v = maxDiff(a.data, p * 4, b.data, j);
            if (v < near) {
              near = v;
              nj = j;
            }
          }
        d[n] = Math.min(near, 255);
        at[n] = nj;
      }
      return { d, at, score: median(d) };
    };
    // the element may sit up to the frame tolerance away in the port (the frame check allows the same)
    let found = nearest(0, 0);
    for (let oy = -shift; oy <= shift && found.score > 0; oy++)
      for (let ox = -shift; ox <= shift && found.score > 0; ox++) {
        if (ox === 0 && oy === 0) continue;
        const r = nearest(ox, oy);
        if (r.score < found.score) found = r;
      }
    const ca = [0, 1, 2].map((k) => median(cores.map((p) => a.data[p * 4 + k])));
    const cb = [0, 1, 2].map((k) => median(found.at.filter((j) => j >= 0).map((j) => b.data[j + k])));
    const gone = Math.max(...cb.map((v, k) => Math.abs(v - bg[k]))) <= INK_LEVELS;
    out.push({
      label: e.label,
      original: hex(ca),
      port: hex(cb),
      delta: found.score,
      ...(gone ? { inkGone: true as const } : {}),
    });
  }
  return out.sort((p, q) => q.delta - p.delta);
}

/** The elements whose core colour differs by more than `maxDelta` levels (the judge's finding). */
export function colourChanges(
  a: PNG,
  b: PNG,
  els: Element[] | null,
  opts: PixelOptions,
  maxDelta: number,
  shiftPt = 2,
): ColourChange[] {
  if (!els || els.length === 0) return [];
  return elementColours(a, b, els, opts, shiftPt).filter((c) => c.delta > maxDelta);
}
