import type { PNG } from 'pngjs';

import type { Rect } from '../structural/types.js';

export type Rgb = [number, number, number];

/** WCAG 2.x relative luminance of an sRGB colour. */
export function luminance([r, g, b]: Rgb): number {
  const f = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** WCAG contrast ratio, 1..21. */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export function hexToRgb(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const key = (r: number, g: number, b: number) => (r << 16) | (g << 8) | b;
const unkey = (k: number): Rgb => [(k >> 16) & 255, (k >> 8) & 255, k & 255];
const dist = (a: Rgb, b: Rgb) =>
  Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

export interface Sampled {
  fg: Rgb;
  bg: Rgb;
  /** Pixels that carry the text colour. */
  inkPx: number;
}

/**
 * Text and background colour of an item, measured from a screenshot. `rect` is in pt (dp), `scale` in px per pt.
 * Background = the most common colour inside the box. Text colour = the most common colour among the pixels far from the
 * background (at least 60 % of the farthest distance), so anti-aliased edges do not pick a blend. Returns null when the
 * box has too little ink to tell (an icon, an empty box, a photo): the caller skips the check rather than guess.
 */
export function sampleColors(img: PNG, rect: Rect, scale: number): Sampled | null {
  const x0 = Math.max(0, Math.floor(rect.x * scale));
  const y0 = Math.max(0, Math.floor(rect.y * scale));
  const x1 = Math.min(img.width, Math.ceil((rect.x + rect.w) * scale));
  const y1 = Math.min(img.height, Math.ceil((rect.y + rect.h) * scale));
  if (x1 - x0 < 3 || y1 - y0 < 3) return null;
  const counts = new Map<number, number>();
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * img.width + x) * 4;
      const k = key(img.data[i], img.data[i + 1], img.data[i + 2]);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  let bgK = 0;
  let bgN = -1;
  for (const [k, n] of counts) if (n > bgN || (n === bgN && k < bgK)) [bgK, bgN] = [k, n];
  const bg = unkey(bgK);
  let far = 0;
  for (const k of counts.keys()) far = Math.max(far, dist(unkey(k), bg));
  if (far < 40) return null;
  let fgK = 0;
  let fgN = 0;
  let ink = 0;
  for (const [k, n] of counts) {
    if (dist(unkey(k), bg) >= far * 0.6) {
      ink += n;
      if (n > fgN || (n === fgN && k < fgK)) [fgK, fgN] = [k, n];
    }
  }
  if (ink < 12) return null;
  return { fg: unkey(fgK), bg, inkPx: ink };
}
