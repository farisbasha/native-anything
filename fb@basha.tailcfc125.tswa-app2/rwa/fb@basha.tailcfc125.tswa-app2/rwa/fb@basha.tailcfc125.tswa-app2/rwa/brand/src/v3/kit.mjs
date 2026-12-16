// Toolkit for the v3 posters: outlined text in any registered font, embedded screenshots, PNG
// size, simple shapes. No browser needed to compose.
import fs from 'node:fs';
import path from 'node:path';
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

export const pngSize = (rel) => {
  const b = fs.readFileSync(path.join(ROOT, rel));
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};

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
