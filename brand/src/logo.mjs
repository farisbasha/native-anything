// Logo v2 geometry. One source of truth; every kit file is derived from it.
import { tokens } from './lib.mjs';

const T = tokens();
export const C = {
  ink: T.color.ink,
  inkD: T.color['ink-on-dark'],
  g: T.color['proof-green'],
  gt: T.color['proof-green-text-on-light'],
  gtd: T.color['proof-green-text-on-dark'],
  bgL: T.color['bg-light'],
  bgD: T.color['bg-dark'],
};

/** Rounded rectangle with a continuous ("smooth") corner. */
export function sq(x, y, w, h, r, k = 1.3, c = 0.4) {
  const p = Math.min(r * k, w / 2, h / 2);
  const q = p * c;
  const X = x + w;
  const Y = y + h;
  return [
    `M${x + p} ${y}`,
    `H${X - p}`,
    `C${X - q} ${y} ${X} ${y + q} ${X} ${y + p}`,
    `V${Y - p}`,
    `C${X} ${Y - q} ${X - q} ${Y} ${X - p} ${Y}`,
    `H${x + p}`,
    `C${x + q} ${Y} ${x} ${Y - q} ${x} ${Y - p}`,
    `V${y + p}`,
    `C${x} ${y + q} ${x + q} ${y} ${x + p} ${y}`,
    'Z',
  ].join('');
}

const col = (o) => ({
  a: o.mono ? o.mono : o.dark ? C.inkD : C.ink, // original frame
  b: o.mono ? o.mono : C.g, // rewrite frame
  check: o.mono ? 'knock' : '#fff',
});

// Geometry shared by A and C (64 grid)
const F = 38;
const A0 = 5;
const B0 = 21;
const S = 4.5;
const R = 9;
const GAP = 2.2;
const CHECK = 'M26.5 32.5 30.8 36.8 38.2 27.4';

const idOf = (v, o) => `m${v}${o.dark ? 'd' : ''}${o.mono ? 'm' : ''}`;
/** Variant A "Interlock" (chosen): two identical frames woven like chain links (alternating over/under), proof check in the lens. */
export function markA(o = {}) {
  const id = idOf('a', o);
  const { a, b } = col(o);
  const pa = sq(A0, A0, F, F, R);
  const pb = sq(B0, B0, F, F, R);
  const g2 = S + GAP * 2;
  const reach = 8;
  const px = [A0 + F, B0]; // ink right edge x green top edge: green passes OVER ink
  const py = [B0, A0 + F]; // green left edge x ink bottom edge: ink passes OVER green
  const cw = o.mono ? o.mono : o.dark ? C.gtd : C.g;
  return `<defs>
<clipPath id="${id}w1"><circle cx="${px[0]}" cy="${px[1]}" r="${reach}"/></clipPath>
<clipPath id="${id}w2"><circle cx="${py[0]}" cy="${py[1]}" r="${reach}"/></clipPath>
<mask id="${id}a" maskUnits="userSpaceOnUse" x="-4" y="-4" width="72" height="72"><rect x="-4" y="-4" width="72" height="72" fill="#fff"/><g clip-path="url(#${id}w1)"><path d="${pb}" fill="none" stroke="#000" stroke-width="${g2}"/></g></mask>
<mask id="${id}b" maskUnits="userSpaceOnUse" x="-4" y="-4" width="72" height="72"><rect x="-4" y="-4" width="72" height="72" fill="#fff"/><g clip-path="url(#${id}w2)"><path d="${pa}" fill="none" stroke="#000" stroke-width="${g2}"/></g></mask>
</defs>
<path d="${pa}" fill="none" stroke="${a}" stroke-width="${S}" mask="url(#${id}a)"/>
<path d="${pb}" fill="none" stroke="${b}" stroke-width="${S}" mask="url(#${id}b)"/>
<path d="${CHECK}" fill="none" stroke="${cw}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`;
}

/** Variant B "Block" (also the small cut, 16-32 px): ink frame behind, one solid green tile, big check. */
export function markB(o = {}) {
  const { a, b } = col(o);
  const frame = sq(5, 5, 36, 36, 10, 1.25);
  const tile = sq(19, 19, 42, 42, 11, 1.25);
  const ck = o.mono ? '#000' : '#fff';
  const knock = !!o.mono;
  const id = idOf('b', o);
  return `${knock ? `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="72" height="72"><rect x="-4" y="-4" width="72" height="72" fill="#fff"/><path d="${tile}" fill="none" stroke="#000" stroke-width="6"/><path d="${tile}" fill="#fff"/><path d="M28 40.5 36 48.5 52 30.5" fill="none" stroke="#000" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/></mask></defs>` : ''}
<g${knock ? ` mask="url(#${id})"` : ''}>
<path d="${frame}" fill="none" stroke="${a}" stroke-width="8"/>
<path d="${tile}" fill="${b}"/></g>
${knock ? '' : `<path d="M28 40.5 36 48.5 52 30.5" fill="none" stroke="${ck}" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>`}`;
}

/** Variant C "Registration": corner brackets of both frames, green overlap, crop-mark feel. */
export function markC(o = {}) {
  const id = idOf('c', o);
  const { a, b } = col(o);
  const br = (x, y, s, r, colr) => {
    const L = 13;
    const X = x + s;
    const Y = y + s;
    return `<path d="M${x} ${y + L}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + L} M${X - L} ${y}H${X - r}Q${X} ${y} ${X} ${y + r}V${y + L} M${X} ${Y - L}V${Y - r}Q${X} ${Y} ${X - r} ${Y}H${X - L} M${x + L} ${Y}H${x + r}Q${x} ${Y} ${x} ${Y - r}V${Y - L}" fill="none" stroke="${colr}" stroke-width="4.5" stroke-linecap="round"/>`;
  };
  const pa = sq(A0, A0, F, F, R);
  const pb = sq(B0, B0, F, F, R);
  return `<defs><clipPath id="${id}"><path d="${pa}"/></clipPath></defs>
<path d="${pb}" fill="${b}" clip-path="url(#${id})"/>
${br(5, 5, 38, 8, a)}
${br(21, 21, 38, 8, b)}
<path d="${CHECK}" fill="none" stroke="#fff" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export const svgWrap = (body, { size, vb = '0 0 64 64', extra = '' } = {}) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${size ? ` width="${size}" height="${size}"` : ''}${extra}>${body}</svg>`;

// ---- wordmark: JetBrains Mono 600, outlined; the hyphen is a custom green pill ----
import { font, textPath } from './lib.mjs';
export function wordmark({ size = 50, x = 0, y = 0, dark = false, mono = null, tracking = -0.035 } = {}) {
  const f = font('mono-600');
  const sc = size / f.unitsPerEm;
  const ink = mono ?? (dark ? C.inkD : C.ink);
  const gcol = mono ?? C.g;
  const str = 'rewrite-anything';
  let cx = x;
  let svg = '';
  for (const ch of str) {
    const g = f.charToGlyph(ch);
    const adv = g.advanceWidth * sc;
    if (ch === '-') {
      const bw = adv * 0.56;
      const bh = size * 0.115;
      const by = y - size * 0.31 - bh / 2;
      svg += `<rect x="${(cx + (adv - bw) / 2).toFixed(2)}" y="${by.toFixed(2)}" width="${bw.toFixed(2)}" height="${bh.toFixed(2)}" rx="${(bh / 2).toFixed(2)}" fill="${gcol}"/>`;
    } else {
      svg += `<path fill="${ink}" d="${g.getPath(cx, y, size).toPathData(2)}"/>`;
    }
    cx += adv + tracking * size;
  }
  return { svg, width: cx - x - tracking * size };
}
export { textPath };
