// The composed poster model. Every template adds elements to a Scene (role, box, colour token, the strings it shows,
// the screenshots it embeds); the SVG is rendered from that list, and the poster checks of `npm run check` run on the
// same list, so no check needs Chrome or has to read outlined text back out of an SVG.
import { TYPE, textPath, tokens } from './lib.mjs';
import { dataUri, pngSize } from './kit-draw.mjs';

const K = tokens().color;
export const pal = (theme) => ({ ...K[theme], theme, dark: theme === 'dark' });
/** Red values of both themes: anything drawn in one of these counts as a red element. */
export const RED_VALUES = new Set([K.light.diff, K.light['diff-text'], K.dark.diff, K.dark['diff-text']].map((c) => c.toUpperCase()));

const r2 = (v) => Math.round(v * 100) / 100;
let uidN = 0;
export const uid = (p = 'u') => `${p}${(uidN++).toString(36)}`;

export class Scene {
  constructor(theme, { w = 1280, h = 640, scale = 2, name = '' } = {}) {
    this.theme = theme;
    this.p = pal(theme);
    this.w = w;
    this.h = h;
    this.scale = scale;
    this.name = name;
    this.els = [];
    this.meta = {};
    uidN = 0; // ids are unique per SVG document, and the same on every run
  }
  /** Resolve a token name (ink, paper, mute, diff, diff-text) or pass a hex through. */
  c(fill) {
    return this.p[fill] ?? fill;
  }
  add(el) {
    this.els.push(el);
    return el;
  }
  /** Outlined text in one of the type roles. y is the baseline. Display text is shifted left by 0.045 x size (optical margin) when optical is set. */
  text(str, { type = 'body', size = 16, x = 0, y = 0, fill = 'ink', anchor = 'start', role = 'text', optical = false, cls = null, block = null, maxW = null } = {}) {
    const t = TYPE[type];
    const x0 = optical ? x - size * 0.045 : x;
    const tp = textPath(String(str), { fontKey: t.f, size, x: x0, y, anchor, tracking: t.track });
    const col = this.c(fill);
    return this.add({ kind: 'text', role, str: String(str), type, size, fill: col, cls, block, maxW, optical, width: tp.width, box: { x: tp.ink.x1, y: tp.ink.y1, w: tp.ink.x2 - tp.ink.x1, h: tp.ink.y2 - tp.ink.y1 }, svg: `<path fill="${col}" d="${tp.d}"/>` });
  }
  rect(x, y, w, h, { fill = 'ink', role = 'shape', stroke = null, sw = 0, cls = null } = {}) {
    const f = fill === 'none' ? 'none' : this.c(fill);
    const s = stroke ? this.c(stroke) : null;
    return this.add({ kind: 'shape', role, fill: f, stroke: s, cls, box: { x, y, w, h }, svg: `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="${f}"${s ? ` stroke="${s}" stroke-width="${sw}"` : ''}/>` });
  }
  /** Raw artwork with a known box: frames, signs, the logotype. strs = strings drawn inside it (for the word check). */
  raw(svg, { role, kind = 'art', box, fills = [], strs = [], shots = [], cls = null, extra = {} }) {
    return this.add({ kind, role, svg, box, fills: fills.map((f) => this.c(f)), strs, shots, cls, ...extra });
  }
  body() {
    return this.els.map((e) => (e.cls ? `<g class="${e.cls}">${e.svg}</g>` : e.svg)).join('');
  }
}

/** A screenshot as an <image>, clipped by the caller. Records what the sharpness check needs. */
export function image(rel, { x, y, w, h, clip }) {
  const { w: iw } = pngSize(rel);
  return { svg: `<image href="${dataUri(rel)}" x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" preserveAspectRatio="none"${clip ? ` clip-path="url(#${clip})"` : ''}/>`, shot: { path: rel, sw: w, srcW: iw } };
}

// ---------------------------------------------------------------- checks (BRAND-SWISS.md section 6, B5)
export const BANNED = ['AI', 'agent', 'agents', 'model', 'models', 'LLM', 'Claude', 'ChatGPT', 'GPT', 'Copilot', 'Gemini', 'Cursor', 'Codex', ['par', 'ity'].join(''), 'ink', 'noise', 'comparator', 'comparators', 'corpus', 'waiver', 'waivers', 'deterministic', 'threshold', 'thresholds'];
const bannedRe = new RegExp(`\\b(${BANNED.join('|')})\\b`, 'i');
const fileOrVersionRe = /\b\d+\.\d+\.\d+\b|\bv\d+(\.\d+)+\b|\b[a-z][\w-]*\.(json|png|svg|md|yaml|yml|ts|js|mjs)\b/;
const inter = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const isRed = (c) => !!c && RED_VALUES.has(String(c).toUpperCase());

/**
 * Check one composed poster (base coordinates, 1280 wide). renderScale = output px per base px (2 for the 1280 x 640
 * posters, u = width / 1280 for launch sizes). info: { allPass, difference, inputs (Set of committed paths) }.
 * Returns a list of problems (empty = fine).
 */
export function checkScene(sc, { allPass = null, difference = false, inputs = null, renderScale = sc.scale, allowData = true } = {}) {
  const margin = 64;
  const u = 1;
  const P = [];
  const at = (e) => `${sc.name} ${sc.theme} ${sc.w}x${sc.h}: ${e.role}${e.str ? ` "${e.str}"` : ''}`;
  const L = margin * u - 0.5;
  const R = sc.w - margin * u + 0.5;
  const T = 32 - 0.5;
  const B = sc.h - 12 + 0.5;
  const placed = sc.els.filter((e) => e.role !== 'bg');
  // 1. inside the margins; no text box over a device frame
  for (const e of placed) {
    const b = e.box;
    const opt = e.optical ? 0.045 * e.size : 0; // display type hangs left by its optical margin
    if (b.x < L - opt || b.x + b.w > R || b.y < T || b.y + b.h > B) P.push(`${at(e)} is outside the margins (${r2(b.x)},${r2(b.y)} ${r2(b.w)}x${r2(b.h)})`);
  }
  const frames = placed.filter((e) => e.role === 'frame');
  for (const t of placed.filter((e) => e.kind === 'text')) for (const f of frames) if (inter(t.box, f.box)) P.push(`${at(t)} overlaps a device frame`);
  // 2. red only on a difference poster, 1 to 4 red elements
  const red = placed.filter((e) => isRed(e.fill) || isRed(e.stroke) || (e.fills ?? []).some(isRed));
  if (!difference && red.length) P.push(`${sc.name} ${sc.theme}: a poster without a difference has ${red.length} red element(s) (${red.map((e) => e.role).join(', ')})`);
  if (difference && (red.length < 1 || red.length > 4)) P.push(`${sc.name} ${sc.theme}: a difference poster must have 1 to 4 red elements, has ${red.length}`);
  // 3. "=" only when everything the poster counts passed, 24 px clear to the frames on both sides
  for (const s of placed.filter((e) => e.role === 'sign-eq')) {
    if (allPass !== true) P.push(`${at(s)}: an "=" is drawn but the data does not say everything passed`);
    const row = frames.filter((f) => f.box.y < s.box.y + s.box.h && s.box.y < f.box.y + f.box.h);
    const left = row.filter((f) => f.box.x + f.box.w <= s.box.x + 0.5).map((f) => s.box.x - (f.box.x + f.box.w));
    const right = row.filter((f) => f.box.x >= s.box.x + s.box.w - 0.5).map((f) => f.box.x - (s.box.x + s.box.w));
    // 24 px clear at the standard width of 96 (a quarter of the sign's width when a layout draws it smaller)
    const need = Math.min(24, s.box.w / 4);
    for (const g of [...left, ...right]) if (g < need - 0.5) P.push(`${at(s)}: only ${r2(g)} px clear to a frame (${r2(need)} needed)`);
  }
  // 4. banned words (word boundary, any case), file names and version numbers
  for (const e of placed) {
    for (const str of [e.str, ...(e.strs ?? [])].filter(Boolean)) {
      const m = str.match(bannedRe);
      if (m) P.push(`${at(e)}: banned word "${m[1]}" in "${str}"`);
      if (!(allowData && e.type === 'data') && fileOrVersionRe.test(str)) P.push(`${at(e)}: file name or version number in "${str}"`);
    }
  }
  // 5. every screenshot is a committed input; sharpness: source width >= shown width x render scale x 0.9
  for (const e of placed) {
    for (const s of e.shots ?? []) {
      if (inputs && !inputs.has(s.path)) P.push(`${sc.name}: screenshot ${s.path} is not in INPUTS / manifest.json`);
      if (s.srcW < s.sw * renderScale * 0.9 - 0.01) P.push(`${sc.name}: ${s.path} is ${s.srcW} px wide, shown at ${r2(s.sw)} px x ${r2(renderScale)}: not sharp`);
    }
  }
  // 6. one headline block, at most one verdict band, at most one "N of M" line
  const blocks = new Set(placed.filter((e) => e.role === 'headline').map((e) => e.block));
  if (blocks.size !== 1) P.push(`${sc.name} ${sc.theme}: ${blocks.size} headline blocks (exactly 1 needed)`);
  if (placed.filter((e) => e.role === 'band').length > 1) P.push(`${sc.name} ${sc.theme}: more than one verdict band`);
  const nOfM = new Set(placed.flatMap((e) => [e.str, ...(e.strs ?? [])]).filter((s) => s && /\b\d+ of \d+\b/.test(s)));
  if (nOfM.size > 1) P.push(`${sc.name} ${sc.theme}: more than one "N of M" line (${[...nOfM].join(' | ')})`);
  // 7. headline lines fit their column span
  for (const e of placed.filter((x) => x.role === 'headline' && x.maxW)) if (e.width > e.maxW + 0.5) P.push(`${at(e)}: ${r2(e.width)} px wide, column span is ${r2(e.maxW)}`);
  return P;
}
