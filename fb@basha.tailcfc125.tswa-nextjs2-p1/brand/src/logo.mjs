// Logo v4 ("Swiss grid"). The mark is pluggable (tokens.json "mark.source"):
//   "file"        the mark is brand/logo/src/mark.svg (64 x 64, drawn in #000000) and logo/src/mark-small.svg for
//                 16-32 px. Every kit file, favicon and poster mark is derived from it: a new mark is a new SVG file.
//   "equals-stop" the generated "=." mark (BRAND-SWISS.md 1.3): two bars and a square stop.
// The logotype is chosen by tokens.json "logotype": "plain" (rewrite-anything, no mark), "equals" (rewrite=anything.)
// or "hyphen" (the mark left of rewrite-anything).
import fs from 'node:fs';
import { out, textPath, tokens } from './lib.mjs';

const T = tokens();
export const MARK_MODE = T.mark.source;
if (!['file', 'equals-stop'].includes(MARK_MODE)) throw new Error(`tokens.json mark.source must be "file" or "equals-stop", not ${MARK_MODE}`);
export const LOGOTYPES = ['plain', 'equals', 'hyphen'];
export const LOGOTYPE = T.logotype;
if (!LOGOTYPES.includes(LOGOTYPE)) throw new Error(`tokens.json logotype must be one of ${LOGOTYPES.join(', ')}, not ${LOGOTYPE}`);

export const INK = '#000';
export const PAPER = '#fff';
export const RED = T.color.light.diff;
export const RED_DARK = T.color.dark.diff;

// ---------------------------------------------------------------- the "=." mark (equals-stop)
/** Exact geometry on a 64 box, baseline y = 52. Three rectangles, no strokes, no radii. */
export const MARK = { bars: [[4, 12, 36, 12], [4, 32, 36, 12]], stop: [44, 36, 16, 16], baseline: 52 };
export const TILE = { bars: [[8, 12, 28, 12], [8, 32, 28, 12]], stop: [40, 36, 16, 16] };
const pathOf = (rs) => rs.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}H${x}z`).join('');
export const MARK_PATH = pathOf([...MARK.bars, MARK.stop]);
export const MARK_BARS_PATH = pathOf(MARK.bars);
export const MARK_STOP_PATH = pathOf([MARK.stop]);
export const TILE_PATH = pathOf([...TILE.bars, TILE.stop]);
const ES = T.marks['equals-stop'];
if (MARK_PATH !== ES.path || TILE_PATH !== ES.tile) throw new Error('logo.mjs geometry differs from tokens.json marks.equals-stop');

const svgOpen = (vb, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${extra}>`;
const r2 = (v) => Math.round(v * 100) / 100;
const r4 = (v) => Math.round(v * 10000) / 10000;
const rect = (x, y, w, h, fill) => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="${fill}"/>`;

// ---------------------------------------------------------------- the file mark
const readSrc = (k) => {
  const f = out(T.mark[k] ?? T.mark.file);
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : null;
};
const SRC = MARK_MODE === 'file' ? { full: readSrc('file'), small: readSrc('small') ?? readSrc('file'), tile: T.mark.tile ? readSrc('tile') : null, diff: T.mark.difference ? readSrc('difference') : null } : null;
if (SRC && !SRC.full) throw new Error(`mark source ${T.mark.file} is missing`);
if (SRC && !/viewBox="0 0 64 64"/.test(SRC.full)) throw new Error(`${T.mark.file} must have viewBox="0 0 64 64"`);
/** Inner content of a 64-box SVG, ink recoloured, ids made unique with a prefix. */
function inner(svg, fill, id = '') {
  let s = svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  s = s.replace(/#000000/gi, fill);
  if (id) s = s.replace(/id="([^"]+)"/g, `id="${id}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${id}$1)`);
  return s;
}
const recolour = (svg, fill) => (fill === '#000000' ? svg : svg.replace(/#000000/gi, fill));

/** The free mark as a file. */
export const markFile = (fill = INK) => (MARK_MODE === 'file' ? recolour(SRC.full, fill === INK ? '#000000' : fill) : `${svgOpen('0 0 64 64')}<path fill="${fill}" d="${MARK_PATH}"/></svg>`);
/** The 16-32 px cut (mark-small*). */
export const markSmallFile = (fill = INK) => (MARK_MODE === 'file' ? recolour(SRC.small, fill === INK ? '#000000' : fill) : `${svgOpen('0 0 64 64')}<path fill="${fill}" d="${TILE_PATH}"/></svg>`);
/** A difference was found: the stop is red. Only the equals-stop mark has this state. */
export const markDifferenceFile = (dark = false) => (MARK_MODE === 'file' ? (SRC.diff ? recolour(SRC.diff, dark ? '#FFFFFF' : '#000000').replace(/#EE3524/gi, dark ? RED_DARK : RED) : null) : MARK_MODE === 'equals-stop' ? `${svgOpen('0 0 64 64')}<path fill="${dark ? PAPER : INK}" d="${MARK_BARS_PATH}"/><path fill="${dark ? RED_DARK : RED}" d="${MARK_STOP_PATH}"/></svg>` : null);
/** The tile (favicons, app icon, avatar): the mark in paper on an ink square, square corners. */
export const tileFile = ({ bg = INK, fg = PAPER, safe = 1 } = {}) => {
  if (MARK_MODE === 'equals-stop') {
    const shapes = safe === 1 ? `<path fill="${fg}" d="${TILE_PATH}"/>` : `<g transform="translate(${32 - 32 * safe} ${32 - 32 * safe}) scale(${safe})"><path fill="${fg}" d="${TILE_PATH}"/></g>`;
    return `${svgOpen('0 0 64 64')}<rect width="64" height="64" fill="${bg}"/>${shapes}</svg>`;
  }
  if (SRC.tile) {
    const t = safe;
    const body = inner(SRC.tile, fg === PAPER ? '#FFFFFF' : fg, 't');
    return `${svgOpen('0 0 64 64')}<rect width="64" height="64" fill="${bg}"/>${t === 1 ? body : `<g transform="translate(${r2(32 - 32 * t)} ${r2(32 - 32 * t)}) scale(${r4(t)})">${body}</g>`}</svg>`;
  }
  const s = 0.78 * safe;
  return `${svgOpen('0 0 64 64')}<rect width="64" height="64" fill="${bg}"/><g transform="translate(${r2(32 - 32 * s)} ${r2(32 - 32 * s)}) scale(${r4(s)})">${inner(SRC.small, fg === PAPER ? '#FFFFFF' : fg, 't')}</g></svg>`;
};
/** favicon.svg: equals-stop = the free mark following the tab's colour scheme; file = the tile. */
export const faviconSvg = () => (MARK_MODE === 'equals-stop' ? `${svgOpen('0 0 64 64')}<style>path{fill:#000}@media (prefers-color-scheme:dark){path{fill:#fff}}</style><path d="${MARK_PATH}"/></svg>` : tileFile());

/** The mark placed on a canvas: top-left of its 64 box at (x, y), box size `size`. */
export function markAt(x, y, size, { ink = INK, stop = null, equalsStop = MARK_MODE === 'equals-stop' } = {}) {
  const g = `<g transform="translate(${r2(x)} ${r2(y)}) scale(${r4(size / 64)})">`;
  if (equalsStop) return `${g}<path fill="${ink}" d="${MARK_BARS_PATH}"/><path fill="${stop ?? ink}" d="${MARK_STOP_PATH}"/></g>`;
  // ids depend only on where the mark is drawn, so the same call gives the same file every time
  const id = `m${Math.round(x)}x${Math.round(y)}s${Math.round(size)}${ink.replace('#', '')}`;
  return `${g}${inner(SRC.full, ink === INK ? '#000000' : ink, id)}</g>`;
}

// ---------------------------------------------------------------- logotypes (y is the text baseline)
/** "rewrite=anything.": the bars and the stop are the equals-stop mark at k = 0.011 em per unit. */
export function logotypeEquals({ x = 0, y = 0, size = 100, ink = INK, stop = null } = {}) {
  const k = 0.011 * size;
  const gap = 0.045 * size;
  let cx = x;
  const a = textPath('rewrite', { fontKey: 'archivo-900', size, x: cx, y, tracking: -0.03 });
  cx += a.width + gap;
  const bars = MARK.bars.map(([, by, bw, bh]) => ({ x: cx, y: y + (by - MARK.baseline) * k, w: bw * k, h: bh * k }));
  cx += 36 * k + gap;
  const b = textPath('anything', { fontKey: 'archivo-900', size, x: cx, y, tracking: -0.03 });
  cx += b.width + 0.03 * size;
  const st = { x: cx, y: y - 16 * k, w: 16 * k, h: 16 * k };
  cx += 16 * k;
  const svg = `<path fill="${ink}" d="${a.d}${b.d}"/>${bars.map((r) => rect(r.x, r.y, r.w, r.h, ink)).join('')}${rect(st.x, st.y, st.w, st.h, stop ?? ink)}`;
  return { svg, width: cx - x, parts: { bars, stop: st, words: [a, b] }, ink: { x1: x, x2: cx, y1: Math.min(a.ink.y1, b.ink.y1), y2: Math.max(a.ink.y2, b.ink.y2) } };
}
/** "rewrite-anything" in Archivo 900, no mark. */
export function logotypePlain({ x = 0, y = 0, size = 100, ink = INK } = {}) {
  const t = textPath('rewrite-anything', { fontKey: 'archivo-900', size, x, y, tracking: -0.03 });
  return { svg: `<path fill="${ink}" d="${t.d}"/>`, width: t.width, ink: { x1: t.ink.x1, x2: t.ink.x2, y1: t.ink.y1, y2: t.ink.y2 } };
}
/** The mark, then "rewrite-anything": gap 0.35 S, mark box = 1.1 S, the box's bottom on the text baseline + 0.1 S. */
export function logotypeHyphen({ x = 0, y = 0, size = 100, ink = INK, equalsStop = MARK_MODE === 'equals-stop' } = {}) {
  if (equalsStop) {
    const s = (0.686 * size) / 40;
    const t = textPath('rewrite-anything', { fontKey: 'archivo-900', size, x: x + 56 * s + 0.35 * size, y, tracking: -0.03 });
    const x2 = x + 56 * s + 0.35 * size + t.width;
    return { svg: `${markAt(x - 4 * s, y - MARK.baseline * s, 64 * s, { ink, equalsStop: true })}<path fill="${ink}" d="${t.d}"/>`, width: x2 - x, ink: { x1: x, x2, y1: Math.min(y - 0.686 * size, t.ink.y1), y2: t.ink.y2 } };
  }
  // file mark: its art (x 3..61, y 9..55 of the 64 box) is centred on the middle of the capitals, 0.86 S tall
  const box = 1.4 * size;
  const k = box / 64;
  const cy = y - 0.343 * size;
  const art = { x1: x, x2: x + 58 * k, y1: cy - 23 * k, y2: cy + 23 * k };
  const tx = art.x2 + 0.3 * size;
  const t = textPath('rewrite-anything', { fontKey: 'archivo-900', size, x: tx, y, tracking: -0.03 });
  const x2 = tx + t.width;
  return { svg: `${markAt(x - 3 * k, cy - 32 * k, box, { ink })}<path fill="${ink}" d="${t.d}"/>`, width: x2 - x, ink: { x1: x, x2, y1: Math.min(art.y1, t.ink.y1), y2: Math.max(art.y2, t.ink.y2) } };
}
/** Two-line logotype for square spaces. */
export function logotypeStacked({ x = 0, y = 0, size = 100, ink = INK, kind = LOGOTYPE } = {}) {
  const y2 = y + 0.92 * size;
  if (kind === 'equals') {
    const k = 0.011 * size;
    const a = textPath('rewrite', { fontKey: 'archivo-900', size, x, y, tracking: -0.03 });
    const bx = x + a.width + 0.045 * size;
    const bars = MARK.bars.map(([, by, bw, bh]) => rect(bx, y + (by - MARK.baseline) * k, bw * k, bh * k, ink)).join('');
    const b = textPath('anything', { fontKey: 'archivo-900', size, x, y: y2, tracking: -0.03 });
    const sx = x + b.width + 0.03 * size;
    const x2 = Math.max(bx + 36 * k, sx + 16 * k);
    return { svg: `<path fill="${ink}" d="${a.d}${b.d}"/>${bars}${rect(sx, y2 - 16 * k, 16 * k, 16 * k, ink)}`, width: x2 - x, ink: { x1: x, x2, y1: a.ink.y1, y2: b.ink.y2 } };
  }
  if (kind === 'hyphen' && MARK_MODE === 'file') {
    // the mark (art 1.4 S wide, aligned to the left edge of the text) over the two text lines
    const box = 1.6 * size;
    const k = box / 64;
    const top = y - 0.686 * size - 0.35 * size - 46 * k;
    const a = textPath('rewrite-', { fontKey: 'archivo-900', size, x, y, tracking: -0.03 });
    const b = textPath('anything', { fontKey: 'archivo-900', size, x, y: y2, tracking: -0.03 });
    return { svg: `${markAt(x - 3 * k, top - 9 * k, box, { ink })}<path fill="${ink}" d="${a.d}${b.d}"/>`, width: Math.max(a.width, b.width, 58 * k), ink: { x1: x, x2: Math.max(a.ink.x2, b.ink.x2, x + 58 * k), y1: top, y2: b.ink.y2 } };
  }
  const a = textPath('rewrite-', { fontKey: 'archivo-900', size, x, y, tracking: -0.03 });
  const b = textPath('anything', { fontKey: 'archivo-900', size, x, y: y2, tracking: -0.03 });
  return { svg: `<path fill="${ink}" d="${a.d}${b.d}"/>`, width: Math.max(a.width, b.width), ink: { x1: x, x2: Math.max(a.ink.x2, b.ink.x2), y1: a.ink.y1, y2: b.ink.y2 } };
}
const BY = { plain: logotypePlain, equals: logotypeEquals, hyphen: logotypeHyphen };
/** The one-line logotype the kit ships (tokens.json "logotype"). */
export const logotype = (o) => BY[LOGOTYPE](o);
export const logotypeOf = (kind) => BY[kind];
export const OTHER_LOGOTYPES = LOGOTYPES.filter((k) => k !== LOGOTYPE);
