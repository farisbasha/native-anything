// Device frames (BRAND-SWISS.md section 3): our own plain geometry, rectangles, one radius, one sensor shape. No vendor
// artwork, no product silhouettes, no side buttons, no logos, no traffic-light dots. Each frame takes the screen width
// sw in canvas px and a committed screenshot, adds itself to a Scene and returns { W, H, screen, scale, el }.
import { pngSize } from './kit-draw.mjs';
import { image, uid } from './model.mjs';
import { TYPE, textPath } from './lib.mjs';

const r2 = (v) => Math.round(v * 100) / 100;
const rr = (x, y, w, h, r, fill, extra = '') => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"${r ? ` rx="${r2(r)}"` : ''} fill="${fill}"${extra}/>`;

/**
 * Status and home/navigation bands, in points (iOS) or dp (Android) of a 393-wide screen. The checker masks these strips
 * (the report says "status bar and home indicator masked"), so the frame covers them on both sides with the screen's
 * flat background colour: what is hidden is exactly what is not compared.
 * iOS: 62 / 34 pt, the tool's own defaults (src/core/config.ts) and what examples/streakly-swiftui/trust/fixture.json
 * records. Android: the tool reads the bars from the phone's window insets at run time (src/modes/app/run-android.ts);
 * the committed Compose report does not record them, so 28 / 48 dp are estimates that fit the committed Galaxy A22
 * captures (status bar with the live clock on top, the navigation bar below).
 */
export const BANDS = { ios: { top: 62, bottom: 34 }, android: { top: 28, bottom: 48 } };

/** Geometry of a phone frame (no drawing): used by the unit check and by the layouts. */
export function phoneGeometry(kind, sw, { iw = 1179, ih = 2556, top = BANDS[kind === 'round' ? 'ios' : 'android'].top, bottom = BANDS[kind === 'round' ? 'ios' : 'android'].bottom } = {}) {
  const sh = Math.round((ih * sw) / iw);
  const b = Math.max(5, Math.round(0.035 * sw));
  const W = sw + 2 * b;
  const H = sh + 2 * b;
  const radius = Math.round((kind === 'round' ? 0.16 : 0.085) * W);
  const pt = sw / 393;
  return { sw, sh, b, W, H, radius, inner: radius - b, top: Math.round(top * pt), bottom: Math.round(bottom * pt) };
}

/**
 * A phone. kind 'round' (iOS-like) or 'square' (Android-like). img = committed PNG path. bands = { top, bottom } in
 * pt/dp; flat = the screen background colour for the bands. ring = { x, y, w, h } in image px: the reported spot.
 */
export function phone(sc, kind, img, { x, y, sw, bands, flat = '#FFFFFF', ring = null, cls = null }) {
  const { w: iw, h: ih } = pngSize(img);
  const g = phoneGeometry(kind, sw, { iw, ih, ...bands });
  const id = uid('ph');
  const sx = x + g.b;
  const sy = y + g.b;
  const im = image(img, { x: sx, y: sy, w: sw, h: g.sh, clip: id });
  const body = rr(x, y, g.W, g.H, g.radius, '#000', sc.p.dark ? ' stroke="#FFFFFF" stroke-width="2"' : '');
  let screen = `<clipPath id="${id}"><rect x="${r2(sx)}" y="${r2(sy)}" width="${sw}" height="${g.sh}" rx="${g.inner}"/></clipPath>${im.svg}`;
  let bandsDrawn = 0;
  if (g.top) {
    screen += `<g clip-path="url(#${id})">${rr(sx, sy, sw, g.top, 0, flat)}</g>`;
    bandsDrawn++;
  }
  if (g.bottom) {
    screen += `<g clip-path="url(#${id})">${rr(sx, sy + g.sh - g.bottom, sw, g.bottom, 0, flat)}</g>`;
    bandsDrawn++;
  }
  // the neutral sensor sits on the covered top band (never on compared pixels)
  if (g.top) {
    const cy = sy + g.top / 2;
    screen += kind === 'round' ? rr(sx + sw / 2 - 0.14 * sw, cy - 0.032 * sw, 0.28 * sw, 0.064 * sw, 0.032 * sw, '#000') : `<circle cx="${r2(sx + sw / 2)}" cy="${r2(cy)}" r="${r2(0.024 * sw)}" fill="#000"/>`;
  }
  const el = sc.raw(`${body}${screen}`, { role: 'frame', box: { x, y, w: g.W, h: g.H }, shots: [im.shot], cls, extra: { device: `phone-${kind}`, bands: bandsDrawn, bandPx: [g.top, g.bottom] } });
  const s = sw / iw;
  if (ring) {
    const p = 8;
    const rx = sx + ring.x * s - p;
    const ry = sy + ring.y * s - p;
    sc.rect(rx, ry, ring.w * s + 2 * p, ring.h * s + 2 * p, { fill: 'none', stroke: 'diff', sw: 5, role: 'ring', cls });
  }
  return { ...g, x, y, screen: { x: sx, y: sy, w: sw, h: g.sh }, scale: s, el };
}
export const phoneRound = (sc, img, o) => phone(sc, 'round', img, o);
export const phoneSquare = (sc, img, o) => phone(sc, 'square', img, o);

/** Tablet: bezel 0.04 sw, outer radius 0.06 W, no sensor. img may be null (an empty screen, frame sheet only). */
export function tablet(sc, img, { x, y, sw, aspect = 0.75, cls = null }) {
  const size = img ? pngSize(img) : null;
  const sh = Math.round(size ? (size.h * sw) / size.w : sw * aspect);
  const b = Math.round(0.04 * sw);
  const W = sw + 2 * b;
  const H = sh + 2 * b;
  const R = Math.round(0.06 * W);
  const id = uid('tb');
  let svg = rr(x, y, W, H, R, '#000', sc.p.dark ? ' stroke="#FFFFFF" stroke-width="2"' : '');
  const shots = [];
  if (img) {
    const im = image(img, { x: x + b, y: y + b, w: sw, h: sh, clip: id });
    svg += `<clipPath id="${id}"><rect x="${x + b}" y="${y + b}" width="${sw}" height="${sh}" rx="${R - b}"/></clipPath>${im.svg}`;
    shots.push(im.shot);
  } else svg += rr(x + b, y + b, sw, sh, R - b, '#FFFFFF');
  const el = sc.raw(svg, { role: 'frame', box: { x, y, w: W, h: H }, shots, cls, extra: { device: 'tablet' } });
  return { W, H, b, radius: R, el };
}

/** Geometry of a browser window w wide: bar 28 (22 under 400), content = inner width, top 16:10 of the capture. */
export function browserGeometry(w) {
  const bar = w < 400 ? 22 : 28;
  const cw = w - 4;
  const ch = Math.round((cw * 10) / 16);
  return { bar, cw, ch, W: w, H: bar + ch + 2 };
}
/** Browser window: 2 px ink outline, square corners, ink bar with a tab block and an address field holding the route. */
export function browser(sc, img, { x, y, w, route = '/', cls = null }) {
  const g = browserGeometry(w);
  const ink = sc.p.dark ? '#FFFFFF' : '#000000';
  const onBar = sc.p.dark ? '#000000' : '#FFFFFF';
  const id = uid('br');
  const ty = (g.bar - 12) / 2;
  const fw = Math.min(260, 0.5 * w);
  const fy = (g.bar - 14) / 2;
  const t = textPath(route, { fontKey: TYPE.data.f, size: 10, x: x + 34 + 6, y: y + fy + 10.5, tracking: 0 });
  let svg = rr(x, y, g.W, g.H, 0, ink);
  svg += rr(x + 10, y + ty, 12, 12, 0, onBar);
  svg += `<rect x="${x + 34 + 1}" y="${y + fy + 1}" width="${r2(fw - 2)}" height="12" fill="none" stroke="${onBar}" stroke-width="2"/>`;
  svg += `<clipPath id="${id}f"><rect x="${x + 36}" y="${y + fy}" width="${r2(fw - 4)}" height="14"/></clipPath><path clip-path="url(#${id}f)" fill="${onBar}" d="${t.d}"/>`;
  const shots = [];
  if (img) {
    const { w: iw, h: ih } = pngSize(img);
    const ihShown = (ih * g.cw) / iw;
    const im = image(img, { x: x + 2, y: y + g.bar, w: g.cw, h: ihShown, clip: id });
    svg += `<clipPath id="${id}"><rect x="${x + 2}" y="${y + g.bar}" width="${g.cw}" height="${g.ch}"/></clipPath>${im.svg}`;
    shots.push(im.shot);
  } else svg += rr(x + 2, y + g.bar, g.cw, g.ch, 0, '#FFFFFF');
  const el = sc.raw(svg, { role: 'frame', box: { x, y, w: g.W, h: g.H }, shots, strs: [route], cls, extra: { device: 'browser' } });
  return { ...g, el, content: { x: x + 2, y: y + g.bar, w: g.cw, h: g.ch } };
}

/** Laptop: screen with an 8 px bezel and a 6 px outer radius; base = one ink bar 10 high, 7 % wider each side. */
export function laptop(sc, img, { x, y, sw, cls = null }) {
  const b = 8;
  const sh = Math.round((sw * 10) / 16);
  const W = sw + 2 * b;
  const ext = 0.07 * sw;
  const id = uid('lp');
  const edge = sc.p.dark ? ' stroke="#FFFFFF" stroke-width="2"' : '';
  let svg = rr(x, y, W, sh + 2 * b, 6, '#000', edge);
  const shots = [];
  if (img) {
    const { w: iw, h: ih } = pngSize(img);
    const im = image(img, { x: x + b, y: y + b, w: sw, h: (ih * sw) / iw, clip: id });
    svg += `<clipPath id="${id}"><rect x="${x + b}" y="${y + b}" width="${sw}" height="${sh}"/></clipPath>${im.svg}`;
    shots.push(im.shot);
  } else svg += rr(x + b, y + b, sw, sh, 0, '#FFFFFF');
  svg += rr(x - ext, y + sh + 2 * b, W + 2 * ext, 10, 0, '#000', edge);
  const el = sc.raw(svg, { role: 'frame', box: { x: x - ext, y, w: W + 2 * ext, h: sh + 2 * b + 10 }, shots, cls, extra: { device: 'laptop' } });
  return { W: W + 2 * ext, H: sh + 2 * b + 10, el };
}

/**
 * Server card (no box): 3 px rule on top, name in label type, the request line in mono, the status code in display 150
 * and one word after it. diff = the code and the word are the difference (red).
 */
export function serverCard(sc, { x, y, w, name, request, code, word, diff = false, rows = [], size = 150, cls = null }) {
  const k = size / 150;
  sc.rect(x, y, w, 3, { role: 'rule', cls });
  sc.text(name, { type: 'label', size: 20 * k, x, y: y + 34 * k, role: 'label', cls });
  sc.text(request, { type: 'data', size: 17 * k, x, y: y + 62 * k, fill: 'mute', role: 'data', cls });
  const c = sc.text(String(code), { type: 'display', size, x, y: y + 196 * k, fill: diff ? 'diff' : 'ink', role: 'figure', optical: true, cls });
  sc.text(word, { type: 'label', size: 24 * k, x: c.box.x + c.box.w + 14 * k, y: y + 196 * k, fill: diff ? 'diff' : 'ink', role: 'label', cls });
  rows.forEach(([key, val, d], i) => sc.text(`${key}: ${val}`, { type: 'data', size: 15 * k, x, y: y + (226 + i * 22) * k, fill: d ? 'diff-text' : 'ink', role: 'data', cls }));
  return { x, y, w, h: (196 + 10 + rows.length * 22) * k };
}

/**
 * Message card (an email, no envelope drawing): 3 px rule, name, To and Subject rows in mono (key mute, value ink; the
 * differing value red), then the count in display 150 with "emails sent".
 */
export function messageCard(sc, { x, y, w, name, rows, count, countWord = 'emails sent', size = 150, cls = null }) {
  const k = size / 150;
  sc.rect(x, y, w, 3, { role: 'rule', cls });
  sc.text(name, { type: 'label', size: 20 * k, x, y: y + 34 * k, role: 'label', cls });
  rows.forEach(([key, val, d], i) => {
    sc.text(key, { type: 'data', size: 15 * k, x, y: y + (62 + i * 26) * k, fill: 'mute', role: 'data', cls });
    sc.text(val, { type: 'data', size: 15 * k, x: x + 84 * k, y: y + (62 + i * 26) * k, fill: d ? 'diff-text' : 'ink', role: 'data', cls });
  });
  if (count != null) {
    const by = y + (62 + rows.length * 26 + 120) * k;
    const c = sc.text(String(count), { type: 'display', size, x, y: by, role: 'figure', optical: true, cls });
    sc.text(countWord, { type: 'label', size: 24 * k, x: c.box.x + c.box.w + 14 * k, y: by, role: 'label', cls });
  }
  return { x, y, w };
}

/** Terminal card: ink rectangle, mono 15 / 22 in white, 20 px padding. PASS in white, FAIL in red. */
export function terminalCard(sc, { x, y, w, lines, size = 15, cls = null }) {
  const lh = size * (22 / 15);
  const pad = 20 * (size / 15);
  const h = pad * 2 + lines.length * lh - (lh - size);
  sc.rect(x, y, w, h, { fill: sc.p.dark ? '#FFFFFF' : '#000000', role: 'terminal', cls });
  const fg = sc.p.dark ? '#000000' : '#FFFFFF';
  lines.forEach((l, i) => {
    const by = y + pad + size * 0.8 + i * lh;
    const m = l.match(/^(.*?)\b(PASS|FAIL)\b(.*)$/);
    if (!m) return sc.text(l, { type: 'data', size, x: x + pad, y: by, fill: fg, role: 'data', cls });
    const a = m[1] ? sc.text(m[1], { type: 'data', size, x: x + pad, y: by, fill: fg, role: 'data', cls }) : null;
    const ax = x + pad + (a ? a.width : 0);
    const v = sc.text(m[2], { type: 'data', size, x: ax, y: by, fill: m[2] === 'FAIL' ? 'diff' : fg, role: 'data', cls });
    if (m[3]) sc.text(m[3], { type: 'data', size, x: ax + v.width, y: by, fill: fg, role: 'data', cls });
  });
  return { x, y, w, h };
}

/** The "=" (36 : 12 : 8): width w, bar w / 3, gap 2w / 9, square ends. Centred on (cx, cy). cls: bar 1 and bar 2 get cls1 / cls2. */
export function eq(sc, cx, cy, w, { cls = null } = {}) {
  const bh = w / 3;
  const g = (w * 2) / 9;
  const ink = sc.c('ink');
  const b1 = rr(cx - w / 2, cy - g / 2 - bh, w, bh, 0, ink);
  const b2 = rr(cx - w / 2, cy + g / 2, w, bh, 0, ink);
  const svg = cls ? `<g class="${cls}1">${b1}</g><g class="${cls}2">${b2}</g>` : `${b1}${b2}`;
  return sc.raw(svg, { role: 'sign-eq', box: { x: cx - w / 2, y: cy - g / 2 - bh, w, h: 2 * bh + g }, fills: ['ink'] });
}
/** The "≠": the same two bars in ink and one red slash from bottom left to top right. */
export function neq(sc, cx, cy, w, { cls = null } = {}) {
  const bh = w / 3;
  const g = (w * 2) / 9;
  const ink = sc.c('ink');
  const hh = bh + g / 2 + 0.45 * bh;
  const t = 0.62 * bh;
  const x1 = cx - 0.42 * hh;
  const x2 = cx + 0.42 * hh;
  sc.raw(`${rr(cx - w / 2, cy - g / 2 - bh, w, bh, 0, ink)}${rr(cx - w / 2, cy + g / 2, w, bh, 0, ink)}`, { role: 'sign-neq', box: { x: cx - w / 2, y: cy - g / 2 - bh, w, h: 2 * bh + g }, fills: ['ink'], cls });
  return sc.raw(`<path fill="${sc.c('diff')}" d="M${r2(x1 - t / 2)} ${r2(cy + hh)}L${r2(x1 + t / 2)} ${r2(cy + hh)}L${r2(x2 + t / 2)} ${r2(cy - hh)}L${r2(x2 - t / 2)} ${r2(cy - hh)}Z"/>`, { role: 'slash', box: { x: x1 - t / 2, y: cy - hh, w: x2 - x1 + t, h: 2 * hh }, fills: ['diff'], cls });
}
