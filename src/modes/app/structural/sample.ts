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
export function sampleRegion(
  png: PNG,
  x: number,
  y: number,
  w: number,
  h: number,
  ring = false,
): Sample | null {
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
      // Tight text regions are mostly glyph: the background is read from the outer 2 px ring only.
      const onRing = !ring || xx - x0 < 2 || x1 - 1 - xx < 2 || yy - y0 < 2 || y1 - 1 - yy < 2;
      if (onRing) counts.set(q, (counts.get(q) ?? 0) + 1);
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
  // text pixels: the 2 % furthest from the background (at least 6), if they differ at all
  const dists = px.map((i) => ({
    i,
    d: (png.data[i] - br) ** 2 + (png.data[i + 1] - bg) ** 2 + (png.data[i + 2] - bb) ** 2,
  }));
  dists.sort((a, b) => b.d - a.d);
  const take = Math.max(6, Math.floor(dists.length * 0.02));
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
 * How text frames are measured for one pair of trees (reference, candidate).
 * - `lines`: both sources declare `capabilities.textBox: 'lines'` (web driver, in-app React Native tree): every text carries
 *   `textRect`, the box of its laid-out lines, measured by the text engine of each side. No screenshot is read for text and
 *   text colours stay the declared ones (CSS colour, React Native style), not pixel samples.
 * - `ink`: at least one side cannot say it (`uiautomator`): both sides are measured on the screenshot, as the drawn ink, so
 *   that both are read the same way.
 * `override` forces one (`--text-box`), e.g. `ink` to re-measure a `lines` pair on screenshots.
 */
export type TextBoxMode = 'lines' | 'ink';
export function textBoxMode(a: ElementTree, b: ElementTree, override?: TextBoxMode): TextBoxMode {
  if (override) return override;
  return a.capabilities?.textBox === 'lines' && b.capabilities?.textBox === 'lines' ? 'lines' : 'ink';
}

/**
 * Fills `style.fg` / `style.bg` of every item from the screenshot (source `pixels`). The screenshot
 * must show the same frame the tree was read from; `scale` is pixels per dp. With `keepDeclaredText`
 * a text item that already has a declared colour keeps it, and its sampled ink goes to `inkFg` (and every sampled text item
 * gets `inkFg` too), so a pair can be compared the same way on both sides.
 */
export function sampleStyles(
  tree: ElementTree,
  png: PNG | string,
  scale = tree.viewport.scale,
  opts: { keepDeclaredText?: boolean } = {},
): ElementTree {
  const img = typeof png === 'string' ? PNG.sync.read(fs.readFileSync(png)) : png;
  const items = tree.items.map((item) => {
    const keep = opts.keepDeclaredText && item.text && !item.interactive && item.style?.fg;
    // Text with a measured ink box: sample the ink plus 3 px of margin, background from the outer
    // ring of that frame (the inside is mostly glyph). Everything else: the whole frame.
    const m = 3;
    const ink = item.ink;
    const s = ink
      ? sampleRegion(
          img,
          ink.x * scale - m,
          ink.y * scale - m,
          ink.w * scale + 2 * m,
          ink.h * scale + 2 * m,
          true,
        )
      : sampleRegion(img, item.rect.x * scale, item.rect.y * scale, item.rect.w * scale, item.rect.h * scale);
    if (!s) return item;
    // a declared text colour is kept; the ink is recorded next to it, so that a pair whose other side is only sampled (an
    // interactive element) can be read the same way on both sides (compare.ts, #729)
    if (keep) return s.fg ? { ...item, style: { ...item.style, inkFg: s.fg } } : item;
    const isText = item.text.length > 0 || item.interactive;
    return {
      ...item,
      style: {
        ...item.style,
        bg: s.bg,
        fg: isText ? (s.fg ?? item.style?.fg) : item.style?.fg,
        ...(opts.keepDeclaredText && isText && s.fg ? { inkFg: s.fg } : {}),
        source: 'pixels' as const,
      },
    };
  });
  return { ...tree, items };
}

/**
 * Adds `ink`, the bounding box of the ink, to every text item (the pixels that differ
 * from the region's background), read from the screenshot. Layout boxes are not comparable across
 * engines: a React Native Text can be stretched to its container, a web element can include its
 * padding. The ink box is what the user sees, and it is measured the same way on both sides.
 * Items without any ink keep their frame. The corners of the region are ignored so a rounded pill
 * around the text is not mistaken for ink.
 */
export function inkRects(tree: ElementTree, png: PNG | string, scale = tree.viewport.scale): ElementTree {
  const img = typeof png === 'string' ? PNG.sync.read(fs.readFileSync(png)) : png;
  const items = tree.items.map((item) => {
    if (!item.text || item.interactive || item.role === 'textbox') return item;
    const x0 = Math.max(0, Math.floor(item.rect.x * scale));
    const y0 = Math.max(0, Math.floor(item.rect.y * scale));
    const x1 = Math.min(img.width, Math.ceil((item.rect.x + item.rect.w) * scale));
    const y1 = Math.min(img.height, Math.ceil((item.rect.y + item.rect.h) * scale));
    const w = x1 - x0;
    const h = y1 - y0;
    if (w < 3 || h < 3) return item;
    const s = sampleRegion(img, x0, y0, w, h);
    if (!s) return item;
    const [br, bg, bb] = [1, 3, 5].map((i) => Number.parseInt(s.bg.slice(i, i + 2), 16));
    const corner = Math.min(10, Math.floor(Math.min(w, h) / 3));
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const inCorner =
          (x < corner || x >= w - corner) &&
          (y < corner || y >= h - corner) &&
          Math.hypot(Math.min(x, w - 1 - x) - corner, Math.min(y, h - 1 - y) - corner) > corner;
        if (inCorner) continue;
        const i = ((y0 + y) * img.width + (x0 + x)) * 4;
        const d = (img.data[i] - br) ** 2 + (img.data[i + 1] - bg) ** 2 + (img.data[i + 2] - bb) ** 2;
        if (d > 48 * 48) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < 0) return item;
    return {
      ...item,
      ink: {
        x: (x0 + minX) / scale,
        y: (y0 + minY) / scale,
        w: (maxX - minX + 1) / scale,
        h: (maxY - minY + 1) / scale,
      },
    };
  });
  return { ...tree, items };
}
