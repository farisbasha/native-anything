// Scene toolkit for posters: palette, outlined text, panels, frame. Everything is SVG with outlined text,
// so a poster renders identically in a browser, in a README <img>, and as a PNG.
import { tokens, textPath } from './lib.mjs';
import { C, markA, svgWrap, wordmark } from './logo.mjs';

const K = tokens().color;
export const pal = (theme) =>
  theme === 'dark'
    ? { dark: true, bg: K['bg-dark'], grid: K['grid-dark'], panel: K['panel-dark'], border: K['panel-border-dark'], ink: K['ink-on-dark'], mute: K['muted-dark'], g: K['proof-green-text-on-dark'], gf: K['proof-green'], red: K['diff-before-dark'], redSoft: K['diff-soft-dark'], greenSoft: '#12332B', track: '#1B2244', white: '#fff' }
    : { dark: false, bg: K['bg-light'], grid: K['grid-light'], panel: K['panel-light'], border: K['panel-border-light'], ink: K.ink, mute: K['muted-light'], g: K['proof-green-text-on-light'], gf: K['proof-green'], red: K['diff-before-light'], redSoft: K['diff-soft-light'], greenSoft: '#E3F6EE', track: '#E6E9F3', white: '#fff' };

/** Outlined text. font: 'h' headline 700, 'hm' 600, 'b' body 500, 'm' mono 500, 'mb' mono 600. */
const FK = { h: 'sans-700', hm: 'sans-600', b: 'sans-500', m: 'mono-500', mb: 'mono-600', mx: 'mono-700' };
export function T(str, { x = 0, y = 0, size = 16, font = 'b', fill = '#000', anchor = 'start', track = 0, cls = '', op = null } = {}) {
  const t = textPath(String(str), { fontKey: FK[font], size, x, y, anchor, tracking: track });
  return `<path${cls ? ` class="${cls}"` : ''} fill="${fill}"${op != null ? ` opacity="${op}"` : ''} d="${t.d}"/>`;
}
export const W = (str, { size = 16, font = 'b', track = 0 } = {}) => textPath(String(str), { fontKey: FK[font], size, tracking: track }).width;

export const rect = (x, y, w, h, r, fill, stroke, sw = 1, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''} ${extra}/>`;

export function pill(label, { x, y, h = 26, px = 12, fill, stroke, color, size = 12, font = 'mb', track = 0.06, w = null, cls = '' }) {
  const tw = W(label, { size, font, track });
  const ww = w ?? Math.round(tw + px * 2);
  return {
    w: ww,
    svg: `<g${cls ? ` class="${cls}"` : ''}>${rect(x, y, ww, h, h / 2, fill, stroke)}${T(label, { x: x + ww / 2, y: y + h / 2 + size * 0.36, size, font, fill: color, anchor: 'middle', track })}</g>`,
  };
}

export const arrow = ({ x, y, len = 40, color, sw = 3 }) => `<g fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="M${x} ${y}H${x + len}M${x + len - 9} ${y - 9}L${x + len} ${y}L${x + len - 9} ${y + 9}"/></g>`;

const SRC_PATTERN = (p, id) => `<pattern id="${id}" width="32" height="32" patternUnits="userSpaceOnUse"><circle cx="16" cy="16" r="1.1" fill="${p.grid}"/></pattern>`;

export const DISCLAIMER = 'Logos are trademarks of their owners; no endorsement implied';

/** Base 1280 x 640 frame: background, dot grid, registration marks, brand bar, footer.
 *  opts.sources: array of repo paths the numbers come from. */
export function frame(theme, inner, { sources = [], tag = '', uid = 'f', defs = '', disclaimer = true } = {}) {
  const p = pal(theme);
  const mark = (x, y) => `<g stroke="${p.mute}" stroke-opacity=".45" stroke-width="1.5" fill="none" stroke-linecap="round"><path d="M${x - 7} ${y}H${x + 7}M${x} ${y - 7}V${y + 7}"/></g>`;
  const wm = wordmark({ size: 17, x: 108, y: 63, dark: p.dark });
  const src = sources.length ? `numbers: ${sources.join(', ')}` : '';
  return `<defs>${SRC_PATTERN(p, `${uid}d`)}${defs}</defs>
<rect width="1280" height="640" fill="${p.bg}"/><rect width="1280" height="640" fill="url(#${uid}d)"/>
${mark(24, 24)}${mark(1256, 24)}${mark(24, 616)}${mark(1256, 616)}
<g transform="translate(64 40) scale(${34 / 64})">${markA({ dark: p.dark })}</g>${wm.svg}
${tag ? T(tag, { x: 1216, y: 62, size: 12, font: 'm', fill: p.mute, anchor: 'end', track: 0.08 }) : ''}
${inner}
${src ? T(src, { x: 64, y: 604, size: 11, font: 'm', fill: p.mute }) : ''}
${disclaimer ? T(DISCLAIMER, { x: 1216, y: 604, size: 11, font: 'm', fill: p.mute, anchor: 'end' }) : ''}`;
}

export const doc = (w, h, body, { extra = '' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"${extra}>${body}</svg>`;

/** Fit a base 1280x640 composition into any canvas, padding with the same background + dot grid. */
export function fit(theme, baseInner, w, h, { uid = 'x' } = {}) {
  const p = pal(theme);
  const s = Math.min(w / 1280, h / 640);
  const ox = (w - 1280 * s) / 2;
  const oy = (h - 640 * s) / 2;
  const pad = ox > 1 || oy > 1;
  const bgp = `<pattern id="${uid}g" width="32" height="32" patternUnits="userSpaceOnUse"><circle cx="16" cy="16" r="1.1" fill="${p.grid}"/></pattern>`;
  return `<defs>${bgp}</defs><rect width="${w}" height="${h}" fill="${p.bg}"/>${pad ? `<rect width="${w}" height="${h}" fill="url(#${uid}g)"/>` : ''}<g transform="translate(${ox.toFixed(2)} ${oy.toFixed(2)}) scale(${s.toFixed(5)})">${baseInner}</g>`;
}
export { C, markA, svgWrap, wordmark };
