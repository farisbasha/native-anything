// Brand v3 ("Daylight") posters. Every poster is 1280 x 640: one headline, one visual (real screenshots from the
// committed proof runs), one plain verdict and one plain number. Numbers and screenshots are read from the repo
// (src/data.mjs); nothing is typed by hand. No AI wording on posters.
import { mark, wordmark } from './logo.mjs';
import { tokens } from './lib.mjs';
import { arrowPath, checkPath, crossPath, para, pngSize, rect, shot, tw, tx } from './v3/kit.mjs';

const K = tokens().color;
export const TM = 'Names are trademarks of their owners. No endorsement implied.';
/** light = sun background; dark = night background for dark-mode READMEs and sites. */
export const pal = (theme) =>
  theme === 'dark'
    ? { dark: true, bg: K.night, ink: K.paper, mute: K['muted-dark'], card: K['panel-dark'], cardInk: K.paper, cardMute: K['muted-dark'], body: '#000000', bodyEdge: '#4A4430', same: K['same-on-dark'], diff: K['diff-on-dark'], pill: K.sun, pillInk: K.ink, pillMute: K['ink-soft'] }
    : { dark: false, bg: K.sun, ink: K.ink, mute: K['ink-soft'], card: K.paper, cardInk: K.ink, cardMute: K['ink-soft'], body: '#000000', bodyEdge: null, same: K.same, diff: K.diff, pill: K.paper, pillInk: K.ink, pillMute: K['ink-soft'] };

const FW = { gin: 'Gin', express: 'Express', nextjs: 'Next.js', flask: 'Flask', expo: 'Expo', swiftui: 'SwiftUI', compose: 'Jetpack Compose' };
const fw = (id) => FW[id] ?? id;
const IMG = (app, screen, kind) => `examples/${app}/parity/img/${screen}-${kind}.png`;
const H = 'brico-800';
const B = 'brico-500';
const L = 'brico-700';

// ---------------------------------------------------------------- building blocks
/** A phone: black body, real screenshot, optional crop of the screenshot height (image px). */
export function device(p, rel, { x, y, w, uid, cropH = null, bez = 9, r = 36 }) {
  const s = shot(rel, { x: x + bez, y: y + bez, w: w - bez * 2, uid, r: r - bez, cropH });
  const h = s.h + bez * 2;
  return { svg: `${rect(x, y, w, h, r, p.body, p.bodyEdge, 2)}${s.svg}`, h, scale: s.s, sx: x + bez, sy: y + bez };
}
/** The verdict pill: check or cross, a title and one plain line. Centred on cx, or left-aligned at x. */
export function verdict(p, { cx = null, x = null, y, title, sub, ok = true, scale = 1 }) {
  const ts = 28 * scale;
  const ss = 17 * scale;
  const hh = 78 * scale;
  const w = Math.max(tw(title, { size: ts, f: H }), sub ? tw(sub, { size: ss, f: B }) : 0) + 104 * scale;
  const x0 = x ?? cx - w / 2;
  const c = ok ? p.same : p.diff;
  const rr = 24 * scale;
  const icx = x0 + 40 * scale;
  const icy = y + hh / 2;
  return {
    w,
    h: hh,
    svg: `${rect(x0, y, w, hh, hh / 2, p.pill)}<circle cx="${icx}" cy="${icy}" r="${rr}" fill="${c}"/>${ok ? checkPath(icx, icy, 27 * scale, '#fff', 5 * scale) : crossPath(icx, icy, 27 * scale, '#fff', 5 * scale)}${tx(title, { x: x0 + 78 * scale, y: sub ? y + 37 * scale : y + 48 * scale, size: ts, f: H, fill: p.pillInk })}${sub ? tx(sub, { x: x0 + 78 * scale, y: y + 61 * scale, size: ss, f: B, fill: p.pillMute }) : ''}`,
  };
}
const label = (p, t, cx, y, size = 18) => tx(t, { x: cx, y, size, f: L, fill: p.ink, anchor: 'middle' });
const eqSign = (p, cx, cy, w = 30) => `${rect(cx - w / 2, cy - w * 0.36, w, w * 0.24, w * 0.12, p.ink)}${rect(cx - w / 2, cy + w * 0.12, w, w * 0.24, w * 0.12, p.ink)}`;

/** Two phones with labels and an equals sign between them, verdict below. Nothing overlaps a screenshot. */
function pair(p, { left, right, x, y = 104, w = 226, gap = 64, cropH, uid, ring = null }) {
  // cropH is in 393-px-wide screenshot units, so 1x and 3x captures crop at the same place
  const crop = (img) => Math.round((cropH * pngSize(img).w) / 393);
  const a = device(p, left.img, { x, y: y + 26, w, uid: `${uid}a`, cropH: crop(left.img) });
  const b = device(p, right.img, { x: x + w + gap, y: y + 26, w, uid: `${uid}b`, cropH: crop(right.img) });
  let s = `${label(p, left.label, x + w / 2, y + 8)}${label(p, right.label, x + w + gap + w / 2, y + 8)}${a.svg}${b.svg}`;
  s += ring ? '' : eqSign(p, x + w + gap / 2, y + 26 + a.h / 2);
  if (ring) {
    const pad = 9;
    const rx = b.sx + ring.x * b.scale - pad;
    const ry = b.sy + ring.y * b.scale - pad;
    const rw = ring.w * b.scale + pad * 2;
    const rh = ring.h * b.scale + pad * 2;
    s += rect(rx, ry, rw, rh, 12, 'none', p.diff, 5);
  }
  return { svg: s, bottom: y + 26 + a.h, cx: x + w + gap / 2 };
}

/** Poster frame: background, logo, footer. */
export function frame(theme, inner, { tm = true } = {}) {
  const p = pal(theme);
  const wm = wordmark({ size: 26, x: 110, y: 68, dark: p.dark });
  return `${rect(0, 0, 1280, 640, 0, p.bg)}<g transform="translate(64 40) scale(${34 / 64})">${mark({ dark: p.dark, uid: `fr${theme[0]}` })}</g>${wm.svg}${inner}${tm ? tx(TM, { x: 64, y: 620, size: 11, f: B, fill: p.mute }) : ''}`;
}
const headline = (p, lines, { x = 64, y = 190, size = 64 } = {}) => para(lines, { x, y, size, f: H, fill: p.ink, lh: 1.03, track: -0.02 });
const body = (p, text, { x = 64, y, maxW = 470, size = 21 }) => para(text, { x, y, size, f: B, fill: p.mute, maxW, lh: 1.38 });

// ---------------------------------------------------------------- posters
export function hero(theme, d) {
  const p = pal(theme);
  const h = headline(p, ['Rewrite any app.', 'Prove nothing', 'changed.'], { y: 196, size: 66 });
  const sub = body(p, 'Move an app or backend to a new framework. rewrite-anything checks screens, data and emails, and shows exactly what is different.', { y: 418, maxW: 500 });
  const ph = pair(p, { left: { img: IMG('streakly-swiftui', 'today', 'original'), label: 'Expo (before)' }, right: { img: IMG('streakly-swiftui', 'today', 'native'), label: 'SwiftUI (after)' }, x: 666, cropH: 690, uid: `h${theme[0]}` });
  const v = verdict(p, { cx: ph.cx, y: ph.bottom + 16, title: 'Looks the same', sub: `${d.ios.summary.pass} of ${d.ios.summary.total} screens match` });
  return frame(theme, `${h.svg}${sub.svg}${tx('Open source. Runs in your CI.', { x: 64, y: 568, size: 19, f: L, fill: p.ink })}${ph.svg}${v.svg}`);
}

/** Animated hero for the README and the site: the rewritten phone slides in, then the verdict lands. */
export function heroAnimated(theme, d) {
  const p = pal(theme);
  const id = `ha${theme[0]}`;
  const inner = hero(theme, d);
  // animate by wrapping the right phone + verdict groups: rebuild them here with classes
  const ph = pair(p, { left: { img: IMG('streakly-swiftui', 'today', 'original'), label: 'Expo (before)' }, right: { img: IMG('streakly-swiftui', 'today', 'native'), label: 'SwiftUI (after)' }, x: 666, cropH: 690, uid: `h${theme[0]}` });
  const v = verdict(p, { cx: ph.cx, y: ph.bottom + 16, title: 'Looks the same', sub: `${d.ios.summary.pass} of ${d.ios.summary.total} screens match` });
  const css = `.${id}v{animation:${id}v 7s cubic-bezier(.3,1.45,.5,1) infinite both;transform-origin:${ph.cx}px ${ph.bottom + 55}px}@keyframes ${id}v{0%,18%{opacity:0;transform:scale(.6)}30%,90%{opacity:1;transform:none}97%,100%{opacity:0;transform:scale(.6)}}@media (prefers-reduced-motion:reduce){.${id}v{animation:none!important}}`;
  return { body: inner.replace(v.svg, `<g class="${id}v">${v.svg}</g>`), css };
}

function appPoster(theme, d, { which, screen, headlineLines, before, after, sub, cropH }) {
  const p = pal(theme);
  const app = which === 'ios' ? 'streakly-swiftui' : 'streakly-compose';
  const s = d[which].summary;
  const h = headline(p, headlineLines, { y: 196, size: 62 });
  const t = body(p, sub, { y: 370, maxW: 480 });
  const ph = pair(p, { left: { img: IMG(app, screen, 'original'), label: before }, right: { img: IMG(app, screen, 'native'), label: after }, x: 666, cropH, uid: `${which}${screen}${theme[0]}` });
  const v = verdict(p, { cx: ph.cx, y: ph.bottom + 16, title: s.pass === s.total ? 'Looks the same' : `${s.pass} of ${s.total} match`, sub: `${s.pass} of ${s.total} screens match`, ok: s.pass === s.total });
  return frame(theme, `${h.svg}${t.svg}${ph.svg}${v.svg}`);
}
export const packSwiftUI = (theme, d) => appPoster(theme, d, { which: 'ios', screen: 'habit', headlineLines: ['Expo app,', 'now in SwiftUI.', 'Same screens.'], before: 'Expo (before)', after: 'SwiftUI (after)', sub: `Every screen captured on the ${d.ios.deviceName} simulator and compared with the original, pixel by pixel.`, cropH: 690 });
export const packCompose = (theme, d) => appPoster(theme, d, { which: 'android', screen: 'today', headlineLines: ['Same app.', 'New framework.'], before: 'Expo (before)', after: 'Jetpack Compose (after)', sub: `The same screens on a real Android phone (${d.android.deviceName}), compared with the original pixel by pixel.`, cropH: 700 });

export function packWeb(theme, d) {
  const p = pal(theme);
  const w = d.web;
  const pass = w.first.filter((s) => s.verdict === 'PASS').length;
  const caught = w.seeded.filter((s) => s.caught).length;
  const h = headline(p, ['Web app to', 'phone app.'], { y: 196, size: 66 });
  const t = body(p, 'A React web app rewritten in Expo, checked on a real Android phone: the same text, buttons, layout and colours on every screen.', { y: 360, maxW: 480 });
  const v1 = verdict(p, { x: 666, y: 150, title: `${pass} of ${w.first.length} screens match`, sub: `First sample app (${w.sample})`, ok: pass === w.first.length });
  const v2 = verdict(p, { x: 666, y: 250, title: `${caught} of ${w.seeded.length} planted mistakes caught`, sub: 'Each one built into the phone app on purpose', ok: caught === w.seeded.length });
  let chips = '';
  let cx = 666;
  let cy = 372;
  for (const s of w.seeded) {
    const cw = tw(s.name, { size: 15, f: L }) + 44;
    if (cx + cw > 1216) {
      cx = 666;
      cy += 44;
    }
    chips += `${rect(cx, cy, cw, 34, 17, p.card)}${s.caught ? checkPath(cx + 17, cy + 17, 14, p.same, 3) : crossPath(cx + 17, cy + 17, 14, p.diff, 3)}${tx(s.name, { x: cx + 32, y: cy + 22, size: 15, f: L, fill: p.cardInk })}`;
    cx += cw + 8;
  }
  return frame(theme, `${h.svg}${t.svg}${v1.svg}${v2.svg}${chips}`);
}

export function caught(theme, d) {
  const p = pal(theme);
  const k = d.caught;
  const base = `examples/streakly-swiftui/parity/img/${k.screen}`;
  const low = Math.round(Math.abs(k.dyPt));
  const h = headline(p, ['Caught a', 'difference.'], { y: 196, size: 66 });
  const t = body(p, `On the first try the on/off ${k.what} sat ${low} pt too low. rewrite-anything marked the exact spot, so the fix was easy. Now every screen matches.`, { y: 352, maxW: 480 });
  const ph = pair(p, { left: { img: `${base}-original.png`, label: 'Expo (before)' }, right: { img: k.firstTry, label: 'SwiftUI, first try' }, x: 666, cropH: 600, uid: `c${theme[0]}`, ring: k.spot });
  const nw = tw(`First try: ${low} pt too low`, { size: 20, f: L }) + 36;
  const note = `${rect(64, 478, nw, 44, 22, p.diff)}${tx(`First try: ${low} pt too low`, { x: 82, y: 507, size: 20, f: L, fill: '#fff' })}`;
  const v = verdict(p, { cx: ph.cx, y: ph.bottom + 22, title: 'Caught, then fixed', sub: `${d.ios.summary.pass} of ${d.ios.summary.total} screens match after the fix` });
  return frame(theme, `${h.svg}${t.svg}${note}${ph.svg}${v.svg}`);
}

function serverCard(p, { x, y, w, name, request, code, word, ok }) {
  const c = ok ? p.same : p.diff;
  return `${rect(x, y, w, 236, 28, p.card)}${tx(name, { x: x + 36, y: y + 54, size: 25, f: H, fill: p.cardInk })}${tx(request, { x: x + 36, y: y + 88, size: 19, f: B, fill: p.cardMute })}<circle cx="${x + 70}" cy="${y + 168}" r="34" fill="${c}"/>${ok ? checkPath(x + 70, y + 168, 36, '#fff', 6) : crossPath(x + 70, y + 168, 36, '#fff', 6)}${tx(String(code), { x: x + 126, y: y + 168, size: 46, f: H, fill: p.cardInk })}${tx(word, { x: x + 126, y: y + 198, size: 20, f: L, fill: c })}`;
}
export function backendFinding(theme, d) {
  const p = pal(theme);
  const c = d.crash;
  const h = headline(p, ['Same request.', 'Different answer.'], { y: 170, size: 58 });
  const req = `${c.method} ${c.path}`;
  const a = serverCard(p, { x: 64, y: 270, w: 500, name: `${fw(c.from)} server (before)`, request: req, code: c.oldStatus, word: 'OK', ok: true });
  const b = serverCard(p, { x: 716, y: 270, w: 500, name: `${fw(c.to)} server (after)`, request: req, code: c.newStatus, word: 'Server error', ok: false });
  const foot = tx(`Caught ${c.crashes} requests that work on the old server and fail on the new one.`, { x: 64, y: 568, size: 21, f: L, fill: p.ink });
  return frame(theme, `${h.svg}${a}${arrowPath(590, 388, 100, p.ink, 5, 14)}${b}${foot}`);
}
export function backendMatch(theme, d) {
  const p = pal(theme);
  const n = d.nextExpress;
  const h = headline(p, ['Backend rewritten.', 'Nothing changed.'], { y: 170, size: 58 });
  const card = (x, name, sub) => `${rect(x, 262, 500, 150, 28, p.card)}<circle cx="${x + 66}" cy="337" r="30" fill="${p.same}"/>${checkPath(x + 66, 337, 32, '#fff', 5.5)}${tx(name, { x: x + 116, y: 330, size: 30, f: H, fill: p.cardInk })}${tx(sub, { x: x + 116, y: 364, size: 18, f: B, fill: p.cardMute })}`;
  const v = verdict(p, { x: 64, y: 448, title: `${n.pass} of ${n.total} checks match`, sub: `${n.requests} requests, ${n.tables} database tables, ${n.access} access rules`, ok: n.pass === n.total });
  return frame(theme, `${h.svg}${card(64, `${fw(n.from)} API`, 'before')}${arrowPath(590, 337, 100, p.ink, 5, 14)}${card(716, fw(n.to), 'after')}${v.svg}${tx('Same answers, same rows in the database, same who-can-do-what.', { x: 64, y: 580, size: 18, f: B, fill: p.mute })}`);
}

export function howItWorks(theme, d) {
  const p = pal(theme);
  const h = headline(p, ['How it works'], { y: 160, size: 58 });
  const col = (i, x, title, text, art) => {
    const lines = para(text, { x, y: 506, size: 18, f: B, fill: p.mute, maxW: 340, lh: 1.35 });
    return `<circle cx="${x + 22}" cy="${226}" r="22" fill="${p.ink}"/>${tx(String(i), { x: x + 22, y: 235, size: 24, f: H, fill: p.bg, anchor: 'middle' })}${art}${para(title, { x, y: 450, size: 25, f: H, fill: p.ink, maxW: 350, lh: 1.15 }).svg}${lines.svg}`;
  };
  // 1: before phone outline -> after phone solid (the mark idea, drawn large)
  const phoneOutline = (x, y) => `${rect(x + 3, y + 3, 70, 136, 16, 'none', p.ink, 6)}${rect(x + 24, y + 14, 28, 8, 4, p.ink)}`;
  const phoneSolid = (x, y) => `${rect(x, y, 76, 142, 18, p.ink)}${rect(x + 24, y + 14, 28, 8, 4, p.bg)}`;
  const art1 = `<g transform="translate(0 0)">${phoneOutline(64, 268)}${arrowPath(158, 339, 64, p.ink, 5, 12)}${phoneSolid(240, 268)}</g>`;
  // 2: two real thumbnails with an equals sign
  const t1 = shot(IMG('streakly-swiftui', 'today', 'original'), { x: 476, y: 268, w: 70, uid: `w1${theme[0]}`, r: 10, cropH: 580 });
  const t2 = shot(IMG('streakly-swiftui', 'today', 'native'), { x: 620, y: 268, w: 70, uid: `w2${theme[0]}`, r: 10, cropH: 580 });
  const art2 = `${rect(470, 262, 82, t1.h + 12, 14, p.body)}${t1.svg}${rect(614, 262, 82, t2.h + 12, 14, p.body)}${t2.svg}${eqSign(p, 583, 262 + (t1.h + 12) / 2, 26)}`;
  // 3: pass and fail pills
  const ok = verdict(p, { x: 848, y: 270, title: 'Pass', sub: null, ok: true, scale: 0.8 });
  const bad = verdict(p, { x: 848, y: 346, title: `${d.caught.what[0].toUpperCase()}${d.caught.what.slice(1)} ${Math.round(Math.abs(d.caught.dyPt))} pt too low`, sub: null, ok: false, scale: 0.8 });
  return frame(
    theme,
    `${h.svg}${col(1, 64, 'Rewrite your app in the new framework', 'Expo to SwiftUI or Compose, Vue to React, Gin to Express, and more.', art1)}${col(2, 470, 'rewrite-anything runs both and compares', 'Screens, data in the database, emails and other side effects.', art2)}${col(3, 848, 'You get a clear pass or fail', 'Every difference with its exact spot, so you know what to fix.', `${ok.svg}${bad.svg}`)}`,
  );
}

export function trustCard(theme, d) {
  const p = pal(theme);
  const t = d.trust;
  const h = headline(p, ['We test the', 'checker too.'], { y: 196, size: 64 });
  const sub = body(p, 'We break apps on purpose and count what it catches. Every miss is listed in the repository.', { y: 352, maxW: 460 });
  const rows = [
    verdict(p, { x: 640, y: 140, title: `${t.real.caught} of ${t.real.defects} real mistakes caught`, sub: 'First-try mistakes from the sample rewrite', ok: t.real.caught === t.real.defects }),
    verdict(p, { x: 640, y: 240, title: `${t.planted.caught} of ${t.planted.trials} planted bugs caught`, sub: `${t.planted.missed} missed, every miss is listed`, ok: true }),
    verdict(p, { x: 640, y: 340, title: `${t.clean.falseAlarms} false alarms on ${t.clean.pairs} matching screens`, sub: `${t.benign.falseAlarms} of ${t.benign.trials} harmless tweaks were flagged`, ok: t.clean.falseAlarms === 0 }),
  ];
  return frame(theme, `${h.svg}${sub.svg}${rows.map((r) => r.svg).join('')}`);
}

/** Any pack without real screenshots: title, from -> to as text, status. Used by `rwa poster`. */
export function genericPackCard(theme, { title, subtitle, from, to, status }) {
  const p = pal(theme);
  const size = Math.min(60, (1152 * 60) / Math.max(tw(title, { size: 60, f: H, track: -0.02 }), 1));
  let s = tx(title, { x: 64, y: 190, size, f: H, fill: p.ink, track: -0.02 });
  if (subtitle) s += para(subtitle, { x: 64, y: 240, size: 21, f: B, fill: p.mute, maxW: 1000, lh: 1.35 }).svg;
  const card = (x, name, sub) => `${rect(x, 320, 340, 150, 28, p.card)}${tx(name, { x: x + 32, y: 380, size: 28, f: H, fill: p.cardInk })}${tx(sub, { x: x + 32, y: 418, size: 18, f: B, fill: p.cardMute })}`;
  s += `${card(64, from.label, 'before')}${arrowPath(426, 395, 70, p.ink, 5, 14)}${card(520, to.label, 'after')}`;
  const st = status === 'verified' || status === 'stable' ? 'Verified' : 'Experimental';
  const sw = tw(st, { size: 17, f: L }) + 32;
  s += `${rect(64, 500, sw, 36, 18, 'none', p.ink, 2)}${tx(st, { x: 80, y: 524, size: 17, f: L, fill: p.ink })}`;
  return frame(theme, s);
}
/** The three packs with real proof get their real poster. */
export function packCard(theme, d, id) {
  if (id === 'expo-to-swiftui') return packSwiftUI(theme, d);
  if (id === 'expo-to-compose') return packCompose(theme, d);
  if (id === 'react-web-to-expo') return packWeb(theme, d);
  throw new Error(`no proof poster for ${id}`);
}

/** Docs-site social card. */
export function ogCard(theme, d, o) {
  const p = pal(theme);
  const h = headline(p, o.head, { y: 250, size: 70 });
  const sub = body(p, o.sub, { y: 250 + o.head.length * 72 + 20, maxW: 700, size: 24 });
  const big = `<g transform="translate(900 170) scale(${300 / 64})">${mark({ dark: p.dark, uid: `og${o.name}${theme[0]}` })}</g>`;
  return frame(theme, `${h.svg}${sub.svg}${big}`);
}

/** Fit a 1280 x 640 composition into any canvas, padding with the background colour. */
export function fit(theme, inner, w, h) {
  const p = pal(theme);
  const s = Math.min(w / 1280, h / 640);
  const ox = (w - 1280 * s) / 2;
  const oy = (h - 640 * s) / 2;
  return `${rect(0, 0, w, h, 0, p.bg)}<g transform="translate(${ox.toFixed(2)} ${oy.toFixed(2)}) scale(${s.toFixed(5)})">${inner}</g>`;
}
export const doc = (w, h, body, { css = '' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${css ? `<style>${css}</style>` : ''}${body}</svg>`;
export { pngSize };
