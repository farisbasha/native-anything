import fs from 'node:fs';

import { PNG } from 'pngjs';

import type { ElementTree } from './types.js';

const hex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

interface Sample {
  bg: string;
  fg?: string;
}

/**
 * Colours of one item, read from the screenshot inside its frame: the most common colour is the
 * background; text colour is the mean of the pixels furthest from it (the dense part of the
 * glyphs, not the anti-aliased rim). Same procedure on both sides, so a web tree and a native
 * tree are judged on what is actually painted, not on what the source says.
 */
export function sampleRegion(png: PNG, x: number, y: number, w: number, h: number): Sample | null {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(png.width, Math.ceil(x + w));
  const y1 = Math.min(png.height, Math.ceil(y + h));
  if (x1 - x0 < 2 || y1 - y0 < 2) return null;
  const counts = new Map<number, number>();
  const px: number[] = [];
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const i = (yy * png.width + xx) * 4;
      // quantise to 4 bits per channel for the histogram
      const q = ((png.data[i] >> 4) << 8) | ((png.data[i + 1] >> 4) << 4) | (png.data[i + 2] >> 4);
      counts.set(q, (counts.get(q) ?? 0) + 1);
      px.push(i);
    }
  }
  let bestQ = 0;
  let bestN = -1;
  for (const [q, n] of counts) {
    if (n > bestN) {
      bestN = n;
      bestQ = q;
    }
  }
  // exact mean of the pixels in the winning bucket
  let sr = 0;
  let sg = 0;
  let sb = 0;
  let n = 0;
  for (const i of px) {
    const q = ((png.data[i] >> 4) << 8) | ((png.data[i + 1] >> 4) << 4) | (png.data[i + 2] >> 4);
    if (q === bestQ) {
      sr += png.data[i];
      sg += png.data[i + 1];
      sb += png.data[i + 2];
      n++;
    }
  }
  const br = sr / n;
  const bg = sg / n;
  const bb = sb / n;
  // text pixels: the 8 % furthest from the background, if they differ at all
  const dists = px.map((i) => ({
    i,
    d: (png.data[i] - br) ** 2 + (png.data[i + 1] - bg) ** 2 + (png.data[i + 2] - bb) ** 2,
  }));
  dists.sort((a, b) => b.d - a.d);
  const take = Math.max(1, Math.floor(dists.length * 0.08));
  const top = dists.slice(0, take);
  let fg: string | undefined;
  if (top[0].d > 40 * 40) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (const { i } of top) {
      r += png.data[i];
      g += png.data[i + 1];
      b += png.data[i + 2];
    }
    fg = hex(r / take, g / take, b / take);
  }
  return { bg: hex(br, bg, bb), fg };
}

/**
 * Fills `style.fg` / `style.bg` of every item from the screenshot (source `pixels`). The screenshot
 * must show the same frame the tree was read from; `scale` is pixels per dp.
 */
export function sampleStyles(tree: ElementTree, png: PNG | string, scale = tree.viewport.scale): ElementTree {
  const img = typeof png === 'string' ? PNG.sync.read(fs.readFileSync(png)) : png;
  const items = tree.items.map((item) => {
    const s = sampleRegion(
      img,
      item.rect.x * scale,
      item.rect.y * scale,
      item.rect.w * scale,
      item.rect.h * scale,
    );
    if (!s) return item;
    const isText = item.text.length > 0 || item.interactive;
    return {
      ...item,
      style: {
        ...item.style,
        bg: s.bg,
        fg: isText ? (s.fg ?? item.style?.fg) : item.style?.fg,
        source: 'pixels' as const,
      },
    };
  });
  return { ...tree, items };
}
