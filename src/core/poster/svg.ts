import fs from 'node:fs';
import path from 'node:path';

import { templatesDir } from '../packs/scaffold.js';

export type ThemeName = 'dark' | 'light';

/** Brand tokens (brand/final/tokens.json) plus one poster-only status colour (amber, for "close"). */
export interface Theme {
  name: ThemeName;
  bg: string;
  panel: string;
  border: string;
  ink: string;
  muted: string;
  faint: string;
  grid: string;
  green: string;
  greenText: string;
  red: string;
  amber: string;
  onGreen: string;
}

export const THEMES: Record<ThemeName, Theme> = {
  dark: {
    name: 'dark',
    bg: '#0B0F1E',
    panel: '#12172E',
    border: '#2A3157',
    ink: '#E6EAF7',
    muted: '#8B93B8',
    faint: '#3A4270',
    grid: '#161C38',
    green: '#19C37D',
    greenText: '#2FD68F',
    red: '#FF6B70',
    amber: '#F2B33D',
    onGreen: '#04210F',
  },
  light: {
    name: 'light',
    bg: '#F6F7FB',
    panel: '#FFFFFF',
    border: '#D9DEEE',
    ink: '#141A33',
    muted: '#5B6382',
    faint: '#C3C9DE',
    grid: '#E6E9F3',
    green: '#19C37D',
    greenText: '#0F9D63',
    red: '#E5484D',
    amber: '#B7791F',
    onGreen: '#04210F',
  },
};

export const esc = (s: string | number): string =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const f1 = (n: number): string => (Math.round(n * 10) / 10).toString();
export const f2 = (n: number): string => n.toFixed(2);

export interface TextOpts {
  size: number;
  weight?: number;
  fill: string;
  mono?: boolean;
  anchor?: 'start' | 'middle' | 'end';
  spacing?: number;
  opacity?: number;
  cls?: string;
  extra?: string;
}

/** Text with the .sans / .mono classes (the font stacks live in the SVG's <style>, so a rasteriser can swap them). */
export function text(x: number, y: number, s: string, o: TextOpts): string {
  const attrs = [
    `x="${f1(x)}"`,
    `y="${f1(y)}"`,
    `class="${o.mono ? 'mono' : 'sans'}${o.cls ? ` ${o.cls}` : ''}"`,
    `font-size="${o.size}"`,
    `font-weight="${o.weight ?? (o.mono ? 500 : 400)}"`,
    `fill="${o.fill}"`,
  ];
  if (o.anchor && o.anchor !== 'start') attrs.push(`text-anchor="${o.anchor}"`);
  if (o.spacing) attrs.push(`letter-spacing="${o.spacing}"`);
  if (o.opacity !== undefined) attrs.push(`opacity="${o.opacity}"`);
  if (o.extra) attrs.push(o.extra);
  return `<text ${attrs.join(' ')}>${esc(s)}</text>`;
}

/** Greedy word wrap using an average glyph width (sans about 0.54 em, mono 0.6 em). */
export function wrap(s: string, size: number, maxWidth: number, mono = false): string[] {
  const cw = size * (mono ? 0.6 : 0.54);
  const max = Math.max(4, Math.floor(maxWidth / cw));
  const lines: string[] = [];
  let cur = '';
  for (const w of s.split(/\s+/)) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= max) cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function lines(x: number, y: number, ls: string[], lh: number, o: TextOpts): string {
  return ls.map((l, i) => text(x, y + i * lh, l, o)).join('');
}

export function rect(x: number, y: number, w: number, h: number, r: number, extra: string): string {
  return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${r}" ${extra}/>`;
}

export const checkPath = (
  cx: number,
  cy: number,
  s: number,
  stroke: string,
  sw: number,
  extra = '',
): string => {
  const k = s / 26;
  const p = (x: number, y: number): string => `${f1(cx + (x - 13) * k)} ${f1(cy + (y - 13) * k)}`;
  return `<path d="M${p(5, 13.5)} L${p(10.5, 19)} L${p(21, 7)}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
};

export const crossPath = (
  cx: number,
  cy: number,
  s: number,
  stroke: string,
  sw: number,
  extra = '',
): string =>
  `<path d="M${f1(cx - s / 2)} ${f1(cy - s / 2)} L${f1(cx + s / 2)} ${f1(cy + s / 2)} M${f1(cx + s / 2)} ${f1(cy - s / 2)} L${f1(cx - s / 2)} ${f1(cy + s / 2)}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" ${extra}/>`;

/** The "Snap" mark (brand/final/mark.svg body), placed at (x, y) with the given pixel size. */
export function mark(t: Theme, x: number, y: number, size: number, id = 'm'): string {
  const ink = t.name === 'dark' ? '#E6EAF7' : '#141A33';
  return `<g transform="translate(${f1(x)} ${f1(y)}) scale(${size / 64})"><defs><clipPath id="${id}"><rect x="5" y="5" width="38" height="38" rx="9"/></clipPath></defs>
<rect x="21" y="21" width="38" height="38" rx="9" fill="#19C37D" clip-path="url(#${id})"/>
<rect x="5" y="5" width="38" height="38" rx="9" fill="none" stroke="${ink}" stroke-width="4.5"/>
<rect x="21" y="21" width="38" height="38" rx="9" fill="none" stroke="#19C37D" stroke-width="4.5"/>
<path d="M26.5 32.5 30.8 36.8 38.2 27.4" fill="none" stroke="#fff" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

const wordmarkCache = new Map<string, { vb: [number, number]; body: string }>();
/** The outlined wordmark (templates/brand), drawn `h` px tall at (x, y). Returns its width too. */
export function wordmark(t: Theme, x: number, y: number, h: number): { svg: string; width: number } {
  let w = wordmarkCache.get(t.name);
  if (!w) {
    const src = fs.readFileSync(path.join(templatesDir(), 'brand', `wordmark-${t.name}.svg`), 'utf8');
    const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(src);
    if (!m) throw new Error('wordmark svg has no viewBox');
    w = { vb: [Number(m[1]), Number(m[2])], body: src.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '') };
    wordmarkCache.set(t.name, w);
  }
  const s = h / w.vb[1];
  return {
    svg: `<g transform="translate(${f1(x)} ${f1(y)}) scale(${s.toFixed(4)})">${w.body}</g>`,
    width: w.vb[0] * s,
  };
}

/** Mark plus wordmark, `h` px tall. */
export function lockup(t: Theme, x: number, y: number, h: number, id = 'lk'): { svg: string; width: number } {
  const wm = wordmark(t, x + h * 1.12, y + h * 0.04, h * 0.92);
  return { svg: mark(t, x, y, h, id) + wm.svg, width: h * 1.12 + wm.width };
}

export const SANS = "-apple-system, 'SF Pro Display', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif";
export const MONO = "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

export interface Canvas {
  w: number;
  h: number;
  theme: Theme;
  title: string;
  desc: string;
  body: string;
  /** Extra CSS (animations). */
  css?: string;
  /** Draw the faint grid. */
  grid?: boolean;
  glow?: boolean;
}

export function canvas(c: Canvas): string {
  const t = c.theme;
  const grid =
    c.grid === false
      ? ''
      : `<pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${t.grid}" stroke-width="1"/></pattern><rect width="${c.w}" height="${c.h}" fill="url(#g)"/>`;
  const glow =
    c.glow === false
      ? ''
      : `<radialGradient id="gl" cx="0.85" cy="0.95" r="0.7"><stop offset="0" stop-color="#19C37D" stop-opacity="${t.name === 'dark' ? 0.16 : 0.1}"/><stop offset="1" stop-color="#19C37D" stop-opacity="0"/></radialGradient><rect width="${c.w}" height="${c.h}" fill="url(#gl)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c.w} ${c.h}" width="${c.w}" height="${c.h}" role="img" aria-labelledby="t d">
<title id="t">${esc(c.title)}</title><desc id="d">${esc(c.desc)}</desc>
<style>.sans{font-family:${SANS}}.mono{font-family:${MONO}}${c.css ?? ''}</style>
<rect width="${c.w}" height="${c.h}" fill="${t.bg}"/><defs>${grid ? '' : ''}</defs>${grid}${glow}
${c.body}
</svg>
`;
}

/** Pill with text. Returns svg and width. */
export function pill(
  t: Theme,
  x: number,
  y: number,
  label: string,
  o: { fill: string; stroke?: string; color: string; size?: number; mono?: boolean; h?: number },
): { svg: string; width: number } {
  const size = o.size ?? 13;
  const h = o.h ?? size + 14;
  const w = label.length * size * (o.mono === false ? 0.56 : 0.62) + 26;
  const svg =
    rect(x, y, w, h, h / 2, `fill="${o.fill}"${o.stroke ? ` stroke="${o.stroke}"` : ''}`) +
    text(x + w / 2, y + h / 2 + size * 0.36, label, {
      size,
      fill: o.color,
      mono: o.mono !== false,
      weight: 600,
      anchor: 'middle',
      spacing: o.mono === false ? 0 : 0.6,
    });
  void t;
  return { svg, width: w };
}
