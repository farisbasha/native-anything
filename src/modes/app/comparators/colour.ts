/**
 * Text and icon colour per element. The ink score counts pixels over the whole screen, so a small glyph painted in another
 * colour (a 14 dp letter in the muted grey instead of the text colour, #469) changes well under 1 % of the ink and passes.
 * This check looks at each labelled leaf element of the original on its own: the colour of its ink on each side, and fails
 * when the two differ by more than `textColourDelta` levels on some channel.
 *
 * The colour of an element's ink ("core colour"): the box's most common colour in the original is its background; the
 * pixels farthest from it (the 20 % farthest, of those more than 24 levels away) are its ink, and their median per channel
 * is the core colour. The median of the strongest pixels ignores anti-aliased edges, so a glyph drawn by another rasteriser
 * keeps its core colour; a recoloured glyph does not. Measured noise (docs/trust/text-colour.md): 0 between two captures of
 * the same original, at most 35 between a clean port and its original; planted recoloured glyphs 122 to 198.
 */
import type { PNG } from 'pngjs';

import type { ColourChange, Element } from '../../../core/types.js';
import { buildIgnoreMask, type PixelOptions } from './pixel.js';

export type { ColourChange } from '../../../core/types.js';

/** A pixel counts as ink of an element when it is more than this many levels from the box's background on some channel. */
const INK_LEVELS = 24;
/** Share of the box's pixels (the farthest from the background) the core colour is read from. */
const CORE_SHARE = 0.2;
/** Fewer ink pixels than this on either side: the element has no colour to compare. */
const MIN_CORE_PX = 5;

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

/** Core colours of every leaf element of the original (pt boxes) in both captures, worst difference first. */
export function elementColours(a: PNG, b: PNG, els: Element[], opts: PixelOptions): ColourChange[] {
  const { width: w, height: h } = a;
  const s = opts.scale;
  const ignore = buildIgnoreMask(w, h, opts);
  const out: ColourChange[] = [];
  for (const e of leafElements(els)) {
    const x0 = Math.max(0, Math.floor(e.x * s));
    const y0 = Math.max(0, Math.floor(e.y * s));
    const x1 = Math.min(w, Math.ceil((e.x + e.w) * s));
    const y1 = Math.min(h, Math.ceil((e.y + e.h) * s));
    const px: number[] = [];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!ignore[y * w + x]) px.push(y * w + x);
    if (px.length === 0) continue;
    const counts = new Map<number, number>();
    for (const p of px) {
      const i = p * 4;
      const k = (a.data[i] << 16) | (a.data[i + 1] << 8) | a.data[i + 2];
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    let bgKey = 0;
    let best = -1;
    for (const [k, n] of counts)
      if (n > best) {
        best = n;
        bgKey = k;
      }
    const bg = [(bgKey >> 16) & 255, (bgKey >> 8) & 255, bgKey & 255];
    const core = (img: PNG): number[] | null => {
      const ink = px
        .map((p) => {
          const i = p * 4;
          const c = [img.data[i], img.data[i + 1], img.data[i + 2]];
          return { c, d: Math.max(...c.map((v, k) => Math.abs(v - bg[k]))) };
        })
        .sort((p, q) => q.d - p.d)
        .slice(0, Math.max(MIN_CORE_PX, Math.floor(px.length * CORE_SHARE)))
        .filter((p) => p.d > INK_LEVELS);
      if (ink.length < MIN_CORE_PX) return null;
      return [0, 1, 2].map((k) => {
        const v = ink.map((p) => p.c[k]).sort((p, q) => p - q);
        return v[v.length >> 1];
      });
    };
    const ca = core(a);
    const cb = core(b);
    if (!ca || !cb) continue;
    out.push({
      label: e.label,
      original: hex(ca),
      port: hex(cb),
      delta: Math.max(...ca.map((v, k) => Math.abs(v - cb[k]))),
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
): ColourChange[] {
  if (!els || els.length === 0) return [];
  return elementColours(a, b, els, opts).filter((c) => c.delta > maxDelta);
}
