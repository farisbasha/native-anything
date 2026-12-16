// Toolkit for the v3 posters: outlined text in any registered font, embedded screenshots, PNG decoding
// (to find the real changed spot in a diff image), simple shapes. No browser needed to compose.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { ROOT, textPath } from '../lib.mjs';

/** Outlined text. f is a font key from lib.mjs (e.g. 'brico-800'). */
export function tx(str, { x = 0, y = 0, size = 16, f, fill = '#000', anchor = 'start', track = 0, op = null } = {}) {
  const t = textPath(String(str), { fontKey: f, size, x, y, anchor, tracking: track });
  return `<path fill="${fill}"${op != null ? ` opacity="${op}"` : ''} d="${t.d}"/>`;
}
export const tw = (str, { size = 16, f, track = 0 }) => textPath(String(str), { fontKey: f, size, tracking: track }).width;

/** Greedy word wrap to a width. */
export function wrap(str, maxW, opt) {
  const words = String(str).split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && tw(next, opt) > maxW) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}
/** Multi-line outlined text; returns { svg, h }. */
export function para(str, { x, y, size, f, fill, lh = 1.3, maxW = 9999, anchor = 'start', track = 0 }) {
  const lines = Array.isArray(str) ? str : wrap(str, maxW, { size, f, track });
  return { svg: lines.map((l, i) => tx(l, { x, y: y + i * size * lh, size, f, fill, anchor, track })).join(''), h: lines.length * size * lh, lines: lines.length };
}

// ---- images ----
const cache = new Map();
export function dataUri(rel) {
  if (!cache.has(rel)) cache.set(rel, `data:image/png;base64,${fs.readFileSync(path.join(ROOT, rel)).toString('base64')}`);
  return cache.get(rel);
}

/** Minimal PNG decoder (8-bit RGB / RGBA, non-interlaced): enough for our committed screenshots. */
export function decodePng(rel) {
  const b = fs.readFileSync(path.join(ROOT, rel));
  let off = 8;
  let w = 0;
  let h = 0;
  let ct = 0;
  const idat = [];
  while (off < b.length) {
    const len = b.readUInt32BE(off);
    const type = b.toString('ascii', off + 4, off + 8);
    const body = b.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      w = body.readUInt32BE(0);
      h = body.readUInt32BE(4);
      if (body[8] !== 8 || body[12] !== 0) throw new Error(`${rel}: only 8-bit non-interlaced PNG supported`);
      ct = body[9];
    } else if (type === 'IDAT') idat.push(body);
    off += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0;
  if (!bpp) throw new Error(`${rel}: colour type ${ct} not supported`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const px = Buffer.alloc(w * h * 4);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)];
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0;
      const up = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (ft === 1) v += a;
      else if (ft === 2) v += up;
      else if (ft === 3) v += (a + up) >> 1;
      else if (ft === 4) {
        const p = a + up - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
      }
      line[i] = v & 255;
    }
    for (let x = 0; x < w; x++) {
      const s = x * bpp;
      const t = (y * w + x) * 4;
      px[t] = line[s];
      px[t + 1] = line[s + 1];
      px[t + 2] = line[s + 2];
      px[t + 3] = bpp === 4 ? line[s + 3] : 255;
    }
    prev = line;
  }
  return { w, h, px };
}
export const pngSize = (rel) => {
  const b = fs.readFileSync(path.join(ROOT, rel));
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};

/** The real changed spot: the largest cluster of red marker pixels that the diff image adds on top of the
 *  original screenshot. Returns a box in image pixels, or null. Computed from the committed images, never typed. */
export function diffSpot(diffRel, originalRel, { cell = 6 } = {}) {
  const D = decodePng(diffRel);
  const O = decodePng(originalRel);
  const red = (P, i) => P.px[i] > 190 && P.px[i + 1] < 90 && P.px[i + 2] < 90;
  const gw = Math.ceil(D.w / cell);
  const gh = Math.ceil(D.h / cell);
  const cnt = new Int32Array(gw * gh);
  for (let y = 0; y < D.h; y++)
    for (let x = 0; x < D.w; x++) {
      const i = (y * D.w + x) * 4;
      if (red(D, i) && !red(O, i)) cnt[Math.floor(y / cell) * gw + Math.floor(x / cell)]++;
    }
  const seen = new Uint8Array(gw * gh);
  let best = null;
  for (let s = 0; s < gw * gh; s++) {
    if (!cnt[s] || seen[s]) continue;
    const q = [s];
    seen[s] = 1;
    let n = 0;
    let x0 = 1e9;
    let y0 = 1e9;
    let x1 = -1;
    let y1 = -1;
    while (q.length) {
      const c = q.pop();
      const cx = c % gw;
      const cy = (c - cx) / gw;
      n += cnt[c];
      x0 = Math.min(x0, cx);
      y0 = Math.min(y0, cy);
      x1 = Math.max(x1, cx);
      y1 = Math.max(y1, cy);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const k = ny * gw + nx;
        if (cnt[k] && !seen[k]) {
          seen[k] = 1;
          q.push(k);
        }
      }
    }
    if (!best || n > best.n) best = { n, x: x0 * cell, y: y0 * cell, w: (x1 - x0 + 1) * cell, h: (y1 - y0 + 1) * cell };
  }
  return best;
}

// ---- shapes ----
export const rect = (x, y, w, h, r, fill, stroke = null, sw = 1, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''}${extra ? ` ${extra}` : ''}/>`;
export const checkPath = (x, y, s, color, sw) => `<path d="M${x - s * 0.42} ${y + s * 0.02}L${x - s * 0.12} ${y + s * 0.32}L${x + s * 0.44} ${y - s * 0.3}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const crossPath = (x, y, s, color, sw) => `<path d="M${x - s * 0.3} ${y - s * 0.3}L${x + s * 0.3} ${y + s * 0.3}M${x + s * 0.3} ${y - s * 0.3}L${x - s * 0.3} ${y + s * 0.3}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`;
export const arrowPath = (x, y, len, color, sw, head = 10) => `<path d="M${x} ${y}H${x + len}M${x + len - head} ${y - head}L${x + len} ${y}L${x + len - head} ${y + head}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;

/** A screenshot clipped to a rounded rectangle. Optional crop (in image px, from the top). */
export function shot(rel, { x, y, w, uid, r = 0, cropH = null }) {
  const { w: iw, h: ih } = pngSize(rel);
  const s = w / iw;
  const hh = (cropH ?? ih) * s;
  const id = `c${uid}`;
  return { svg: `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${r}"/></clipPath><image href="${dataUri(rel)}" x="${x}" y="${y}" width="${w}" height="${ih * s}" preserveAspectRatio="none" clip-path="url(#${id})"/>`, h: hh, s };
}

export const svgDoc = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;
