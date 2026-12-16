// Logo v3 ("Daylight") geometry. One source of truth; every kit file is derived from it.
// The mark: the app before (outlined phone) = the app after (solid phone). Two phones and an equals sign.
import { tokens, font, textPath } from './lib.mjs';

const T = tokens();
export const C = {
  ink: T.color.ink,
  paper: T.color.paper,
  sun: T.color.sun,
  same: T.color.same,
  diff: T.color.diff,
  night: T.color.night,
};

const phone = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
const pill = (x, y, w, h) => phone(x, y, w, h, h / 2);

// 64 grid. Full mark (>= 40 px) and small cut (16-32 px) share the idea, the small cut is chunkier.
const G = {
  full: { y: 6, w: 23, h: 52, r: 6.5, xl: 2.5, xr: 38.5, sw: 4, notch: [8, 3.6, 4.2], eq: [27.5, 9, 4.2, 25.6, 34.2] },
};

const idOf = (k, o) => `rw${k}${o.dark ? 'd' : ''}${o.mono ? 'm' : ''}${o.uid ?? ''}`;
/** The mark. o.dark: for dark backgrounds. o.mono: single colour. */
export function mark(o = {}) {
  const g = G.full;
  const ink = o.mono ?? (o.dark ? C.paper : C.ink);
  if (o.small) return markSmall(o);
  const id = idOf('f', o);
  const [nw, nh, ny] = g.notch;
  const notchL = pill(g.xl + (g.w - nw) / 2, g.y + ny, nw, nh);
  const notchR = pill(g.xr + (g.w - nw) / 2, g.y + ny, nw, nh);
  const [ex, ew, eh, e1, e2] = g.eq;
  const inset = g.sw / 2;
  return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-2" y="-2" width="68" height="68"><rect x="-2" y="-2" width="68" height="68" fill="#fff"/><path d="${notchR}" fill="#000"/></mask></defs>
<path d="${phone(g.xl + inset, g.y + inset, g.w - g.sw, g.h - g.sw, g.r - inset)}" fill="none" stroke="${ink}" stroke-width="${g.sw}"/>
<path d="${notchL}" fill="${ink}"/>
<path d="${phone(g.xr, g.y, g.w, g.h, g.r)}" fill="${ink}" mask="url(#${id})"/>
<path d="${pill(ex, e1, ew, eh)}${pill(ex, e2, ew, eh)}" fill="${ink}"/>`;
}
/** The 16-32 px cut: one phone with the equals sign knocked out of its screen (two phones do not survive 16 px). */
export function markSmall(o = {}) {
  const ink = o.mono ?? (o.dark ? C.paper : C.ink);
  const id = idOf('s', o);
  return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-2" y="-2" width="68" height="68"><rect x="-2" y="-2" width="68" height="68" fill="#fff"/><path d="${pill(25, 8, 14, 5)}${pill(20, 25, 24, 7)}${pill(20, 37, 24, 7)}" fill="#000"/></mask></defs>
<path d="${phone(12, 1, 40, 62, 10)}" fill="${ink}" mask="url(#${id})"/>`;
}
export const markA = (o = {}) => mark(o);

export const svgWrap = (body, { size, vb = '0 0 64 64', extra = '' } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${size ? ` width="${size}" height="${size}"` : ''}${extra}>${body}</svg>`;

// ---- wordmark: Bricolage Grotesque 800, outlined ----
export function wordmark({ size = 50, x = 0, y = 0, dark = false, mono = null, tracking = -0.02 } = {}) {
  const ink = mono ?? (dark ? C.paper : C.ink);
  const t = textPath('rewrite-anything', { fontKey: 'brico-800', size, x, y, tracking });
  return { svg: `<path fill="${ink}" d="${t.d}"/>`, width: t.width };
}
export { font, textPath };
