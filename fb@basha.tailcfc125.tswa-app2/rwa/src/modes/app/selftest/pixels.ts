import type { PNG } from 'pngjs';

import { PNG as PngCtor } from 'pngjs';

import type { Element } from '../comparators/frames.js';

/** Pixel box in px, x1/y1 exclusive, always inside the image. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export type Rgb = [number, number, number];

export const clonePng = (p: PNG): PNG => {
  const q = new PngCtor({ width: p.width, height: p.height });
  p.data.copy(q.data);
  return q;
};

export const boxOf = (e: Pick<Element, 'x' | 'y' | 'w' | 'h'>, scale: number, img: PNG): Box => ({
  x0: Math.max(0, Math.round(e.x * scale)),
  y0: Math.max(0, Math.round(e.y * scale)),
  x1: Math.min(img.width, Math.round((e.x + e.w) * scale)),
  y1: Math.min(img.height, Math.round((e.y + e.h) * scale)),
});

const at = (img: PNG, x: number, y: number) => (y * img.width + x) * 4;
export const rgbAtPx = (img: PNG, x: number, y: number): Rgb => rgbAt(img, x, y);
const rgbAt = (img: PNG, x: number, y: number): Rgb => {
  const i = at(img, x, y);
  return [img.data[i], img.data[i + 1], img.data[i + 2]];
};
const key = (c: Rgb) => (c[0] << 16) | (c[1] << 8) | c[2];
const unkey = (k: number): Rgb => [(k >> 16) & 255, (k >> 8) & 255, k & 255];

function mode(colors: Iterable<Rgb>): Rgb {
  const n = new Map<number, number>();
  for (const c of colors) n.set(key(c), (n.get(key(c)) ?? 0) + 1);
  let best = 0;
  let bk = 0xffffff;
  for (const [k, v] of n)
    if (v > best) {
      best = v;
      bk = k;
    }
  return unkey(bk);
}

/** Most common colour of the whole image (the screen background). */
export function screenBg(img: PNG): Rgb {
  const out: Rgb[] = [];
  for (let y = 0; y < img.height; y += 3) for (let x = 0; x < img.width; x += 3) out.push(rgbAt(img, x, y));
  return mode(out);
}

/** Most common colour of the 3 px ring just outside a box: what surrounds the element. */
export function ringBg(img: PNG, b: Box): Rgb {
  const out: Rgb[] = [];
  const x0 = Math.max(0, b.x0 - 3);
  const x1 = Math.min(img.width - 1, b.x1 + 2);
  const y0 = Math.max(0, b.y0 - 3);
  const y1 = Math.min(img.height - 1, b.y1 + 2);
  for (let x = x0; x <= x1; x++) {
    out.push(rgbAt(img, x, y0), rgbAt(img, x, y1));
  }
  for (let y = y0; y <= y1; y++) {
    out.push(rgbAt(img, x0, y), rgbAt(img, x1, y));
  }
  return mode(out);
}

export function fill(img: PNG, b: Box, c: Rgb): void {
  for (let y = b.y0; y < b.y1; y++)
    for (let x = b.x0; x < b.x1; x++) {
      const i = at(img, x, y);
      img.data[i] = c[0];
      img.data[i + 1] = c[1];
      img.data[i + 2] = c[2];
      img.data[i + 3] = 255;
    }
}

export function grab(img: PNG, b: Box): Buffer {
  const w = b.x1 - b.x0;
  const out = Buffer.alloc(w * (b.y1 - b.y0) * 4);
  for (let y = b.y0; y < b.y1; y++)
    img.data.copy(out, (y - b.y0) * w * 4, at(img, b.x0, y), at(img, b.x1, y));
  return out;
}

export function put(img: PNG, b: Box, data: Buffer, dx: number, dy: number): void {
  const w = b.x1 - b.x0;
  for (let y = b.y0; y < b.y1; y++) {
    const ty = y + dy;
    if (ty < 0 || ty >= img.height) continue;
    for (let x = b.x0; x < b.x1; x++) {
      const tx = x + dx;
      if (tx < 0 || tx >= img.width) continue;
      data.copy(
        img.data,
        at(img, tx, ty),
        ((y - b.y0) * w + (x - b.x0)) * 4,
        ((y - b.y0) * w + (x - b.x0)) * 4 + 4,
      );
    }
  }
}

/** Moves the content of a box by (dx, dy) px; the vacated area takes the surrounding colour. */
export function moveBox(img: PNG, b: Box, dx: number, dy: number): void {
  const bg = ringBg(img, b);
  const data = grab(img, b);
  fill(img, b, bg);
  put(img, b, data, dx, dy);
}

/** Moves a full-width band of rows [y0, y1) by dy px; the vacated rows take `bg`. */
export function moveBand(img: PNG, y0: number, y1: number, dy: number, bg: Rgb): void {
  const b = { x0: 0, y0, x1: img.width, y1 };
  const data = grab(img, b);
  fill(img, { x0: 0, y0: Math.min(y0, y0 + dy), x1: img.width, y1: Math.max(y1, y1 + dy) }, bg);
  put(img, b, data, 0, dy);
}

export function mapBox(img: PNG, b: Box, fn: (c: Rgb, x: number, y: number) => Rgb): void {
  for (let y = b.y0; y < b.y1; y++)
    for (let x = b.x0; x < b.x1; x++) {
      const i = at(img, x, y);
      const c = fn([img.data[i], img.data[i + 1], img.data[i + 2]], x, y);
      img.data[i] = c[0];
      img.data[i + 1] = c[1];
      img.data[i + 2] = c[2];
    }
}

/** Pixels in the box that differ from the surrounding colour by more than `tol` on any channel. */
export function inkCount(img: PNG, b: Box, tol = 24): number {
  const bg = ringBg(img, b);
  let n = 0;
  for (let y = b.y0; y < b.y1; y++)
    for (let x = b.x0; x < b.x1; x++) {
      const c = rgbAt(img, x, y);
      if (Math.max(Math.abs(c[0] - bg[0]), Math.abs(c[1] - bg[1]), Math.abs(c[2] - bg[2])) > tol) n++;
    }
  return n;
}

/** Number of unmasked pixels that differ at all between two same-size images. */
export function changedPixels(a: PNG, b: PNG, topPx: number, bottomPx: number): number {
  let n = 0;
  for (let y = topPx; y < Math.min(bottomPx, a.height); y++)
    for (let x = 0; x < a.width; x++) {
      const i = at(a, x, y);
      if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) n++;
    }
  return n;
}

/** Deterministic 32-bit PRNG (mulberry32), so benign noise is the same on every run. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
