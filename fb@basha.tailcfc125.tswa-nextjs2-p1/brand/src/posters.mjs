// Brand v4 ("Swiss grid") posters. Every poster: one headline, one picture, one verdict, one plain number, light and
// dark. Numbers and screenshots are read from the committed reports (src/data.mjs); nothing is typed by hand.
// A poster is a spec (copy + a visual + what the data says); arrangements (split, t, banner, stack) lay it out on the
// grid of the target canvas, into a Scene that the checks of `npm run check` read (src/model.mjs).
import { Scene } from './model.mjs';
import { col, span } from './grid.mjs';
import { TYPE, textPath } from './lib.mjs';
import { logotype, markAt } from './logo.mjs';
import { BANDS, browser, eq, messageCard, neq, phone, serverCard, terminalCard } from './frames.mjs';
import { REC } from './data.mjs';

export const TM = 'Names are trademarks of their owners. No endorsement implied.';
const FW = { gin: 'Gin', express: 'Express', nextjs: 'Next.js', flask: 'Flask', expo: 'Expo', swiftui: 'SwiftUI', compose: 'Jetpack Compose', vue: 'Vue', react: 'React', laravel: 'Laravel' };
const fw = (id) => FW[id] ?? id;
/** The verdicts a poster may use (BRAND-SWISS.md 4.2). Add here, never in a poster. */
export const VERDICTS = ['Looks the same.', 'Same content.', 'Works the same.', 'Same emails.', 'Caught, then fixed.'];
const verdict = (v) => {
  if (!VERDICTS.includes(v)) throw new Error(`"${v}" is not one of the verdicts in posters.mjs VERDICTS`);
  return v;
};
const width = (str, type, size) => textPath(String(str), { fontKey: TYPE[type].f, size, tracking: TYPE[type].track }).width;
/** Largest size in `sizes` at which the widest line fits maxW. */
export const fitSize = (lines, maxW, sizes = [80, 72, 64, 56]) => sizes.find((s) => Math.max(...lines.map((l) => width(l, 'display', s))) <= maxW) ?? sizes.at(-1);
/** Greedy word wrap for body text. */
const wrap = (str, maxW, type = 'body', size = 21) => {
  const out = [];
  let cur = '';
  for (const w of String(str).split(' ')) {
    const n = cur ? `${cur} ${w}` : w;
    if (cur && width(n, type, size) > maxW) {
      out.push(cur);
      cur = w;
    } else cur = n;
  }
  if (cur) out.push(cur);
  return out;
};

// ---------------------------------------------------------------- shared pieces
function top(sc) {
  sc.rect(0, 0, sc.w, sc.h, { fill: 'paper', role: 'bg' });
  const l = logotype({ x: col(1), y: 66, size: 26, ink: sc.c('ink') });
  sc.raw(l.svg, { role: 'logo', box: { x: l.ink.x1, y: l.ink.y1, w: l.ink.x2 - l.ink.x1, h: l.ink.y2 - l.ink.y1 }, fills: ['ink'] });
}
const foot = (sc, tm = true) => tm && sc.text(TM, { type: 'body', size: 11, x: col(12) + 74, y: sc.h - 18, anchor: 'end', fill: 'mute', role: 'tm' });
let blockN = 0;
function headline(sc, lines, { x = col(1), y, size, maxW, lh = 0.92 }) {
  const block = `h${blockN++}`;
  lines.forEach((l, i) => sc.text(l, { type: 'display', size, x, y: y + i * size * lh, role: 'headline', optical: true, block, maxW }));
  return y + (lines.length - 1) * size * lh;
}
function para(sc, lines, { x = col(1), y, size = 21, fill = 'ink', type = 'body', lh = 1.38, role = 'body' }) {
  lines.forEach((l, i) => sc.text(l, { type, size, x, y: y + i * size * lh, fill, role }));
  return y + (lines.length - 1) * size * lh;
}
/** The verdict band: ink, square, 56 high; the verdict in display 28 and the plain number in body 19, in paper. */
function band(sc, { x, y, w, h = 56, title, num, cls = null }) {
  sc.rect(x, y, w, h, { role: 'band', cls });
  sc.text(verdict(title), { type: 'display', size: 28, x: x + 20, y: y + h / 2 + 10, fill: 'paper', role: 'verdict', cls });
  if (num) sc.text(num, { type: 'body', size: 19, x: x + w - 20, y: y + h / 2 + 7, anchor: 'end', fill: 'paper', role: 'number', cls });
}
const label = (sc, t, x, y, o = {}) => sc.text(t, { type: 'label', size: 17, x, y, role: 'label', ...o });

/**
 * Two phones: left one at col 7, right one flush with the end of col 12, labels on baseline top - 12, the sign centred
 * between them at the middle of the taller frame. Returns the pair's box for the band.
 */
function phonePair(sc, { kind, left, right, sw, bands, flat, sign = 'eq', ring = null, x0 = col(7), x1 = col(12) + 74, top = 104, cls = {} }) {
  const A = phone(sc, kind, left.img, { x: x0, y: top, sw, bands, flat });
  const B = phone(sc, kind, right.img, { x: x1 - A.W, y: top, sw, bands, flat, ring, cls: cls.right });
  label(sc, left.label, x0, top - 12);
  // a label longer than its device ends at the device's right edge instead
  const rw = width(right.label, 'label', 17);
  label(sc, right.label, rw > A.W ? x1 : x1 - A.W, top - 12, { cls: cls.right, anchor: rw > A.W ? 'end' : 'start' });
  const cx = (x0 + A.W + x1 - A.W) / 2;
  const cy = top + Math.max(A.H, B.H) / 2;
  (sign === 'eq' ? eq : neq)(sc, cx, cy, 96, { cls: cls.sign });
  return { x: x0, y: top, w: x1 - x0, bottom: top + Math.max(A.H, B.H) };
}

// ---------------------------------------------------------------- poster specs
// spec: { name, layout: 'split' | 't', headline: [lines], banner?: [lines], text(sc, y) draws what goes under the
// headline in SPLIT, visual(sc) draws the picture in base coordinates and returns its box, band, foot, allPass, difference }
const iosShot = (screen, side) => `${REC}/${screen}/${side}.png`;
const pairSpec = (d, which) => (which === 'ios' ? { kind: 'round', sw: 190, bands: { top: d.iosBands.top, bottom: d.iosBands.bottom }, flat: d.iosBands.flat } : { kind: 'square', sw: 182, bands: { top: BANDS.android.top, bottom: BANDS.android.bottom }, flat: d.android.flat });

export const SPECS = {
  hero: (d) => {
    const s = d.ios.summary;
    const all = s.pass === s.total;
    void d.mails; // "emails" in the sub line is backed by the Laravel proof; the loader throws if it is gone
    return {
      name: 'hero',
      layout: 'split',
      headline: ['Rewrite', 'any app.', 'Prove nothing', 'changed.'],
      banner: ['Rewrite any app.', 'Prove nothing', 'changed.'],
      sub: 'Move an app or backend to a new framework. Check screens, data and emails against the original. Open source. Runs in CI.',
      visual: (sc, cls = {}) => phonePair(sc, { ...pairSpec(d, 'ios'), left: { img: iosShot('today', 'original'), label: 'Expo (before)' }, right: { img: iosShot('today', 'native'), label: 'SwiftUI (after)' }, sign: all ? 'eq' : 'neq', cls }),
      band: { title: 'Looks the same.', num: `${s.pass} of ${s.total} screens match` },
      allPass: all,
    };
  },
  'pack-expo-to-swiftui': (d) => {
    const s = d.ios.summary;
    const all = s.pass === s.total;
    return {
      name: 'pack-expo-to-swiftui',
      pack: 'expo-to-swiftui',
      verdict: true,
      layout: 'split',
      headline: ['Same app.', 'Now in', 'SwiftUI.'],
      figure: { big: `${s.pass}/${s.total}`, lines: ['screens look the same', `on the ${d.ios.deviceName.replace(/ simulator$/i, '')} simulator`] },
      visual: (sc) => phonePair(sc, { ...pairSpec(d, 'ios'), left: { img: iosShot('habit', 'original'), label: 'Expo (before)' }, right: { img: iosShot('habit', 'native'), label: 'SwiftUI (after)' }, sign: all ? 'eq' : 'neq' }),
      band: all ? { title: 'Looks the same.', num: `${s.pass} of ${s.total} screens match` } : null,
      allPass: all,
    };
  },
  'pack-expo-to-compose': (d) => {
    const s = d.android.summary;
    const all = s.pass === s.total;
    return {
      name: 'pack-expo-to-compose',
      pack: 'expo-to-compose',
      verdict: true,
      layout: 'split',
      headline: ['Same app.', 'New', 'framework.'],
      banner: ['Same app.', 'New framework.'],
      figure: { big: `${s.pass}/${s.total}`, lines: ['screens look the same', 'on a real Android phone'] },
      visual: (sc) => phonePair(sc, { ...pairSpec(d, 'android'), left: { img: 'examples/streakly-compose/proof/img/today-original.png', label: 'Expo (before)' }, right: { img: 'examples/streakly-compose/proof/img/today-native.png', label: 'Jetpack Compose (after)' }, sign: all ? 'eq' : 'neq' }),
      band: all ? { title: 'Looks the same.', num: `${s.pass} of ${s.total} screens match` } : null,
      allPass: all,
    };
  },
  'caught-difference': (d) => {
    const k = d.caught;
    const s = d.ios.summary;
    const low = Math.round(Math.abs(k.dyPt));
    return {
      name: 'caught-difference',
      layout: 'split',
      headline: ['Caught a', 'difference.'],
      figure: { big: `${low} pt`, red: true, below: `too low. The on/off ${k.what}, on the first try. The exact spot is marked, so the fix was easy.` },
      visual: (sc) => phonePair(sc, { ...pairSpec(d, 'ios'), left: { img: k.original, label: 'Expo (before)' }, right: { img: k.firstTry, label: 'SwiftUI, first try' }, sign: 'neq', ring: k.spot }),
      band: s.pass === s.total ? { title: 'Caught, then fixed.', num: `${s.pass} of ${s.total} match after the fix` } : null,
      allPass: false,
      difference: true,
    };
  },
  'backend-finding': (d) => {
    const c = d.crash;
    const req = `${c.method} ${c.path}`;
    return {
      name: 'backend-finding',
      layout: 't',
      headline: ['Same request.', 'Different answer.'],
      visual: (sc) => {
        serverCard(sc, { x: col(1), y: 290, w: span(5), name: `${fw(c.from)} (before)`, request: req, code: c.oldStatus, word: 'OK' });
        neq(sc, 640, 400, 96);
        serverCard(sc, { x: col(8), y: 290, w: span(5), name: `${fw(c.to)} (after)`, request: req, code: c.newStatus, word: 'Server error', diff: true });
        return { x: col(1), y: 290, w: 1152, bottom: 500 };
      },
      foot: `${c.crashes} requests work on the old server and fail on the new one.`,
      allPass: false,
      difference: true,
    };
  },
  'backend-match': (d) => {
    const n = d.nextExpress;
    const all = n.pass === n.total;
    return {
      name: 'backend-match',
      layout: 't',
      headline: ['Backend rewritten.', 'Nothing changed.'],
      banner: ['Backend rewritten.', 'Nothing changed.'],
      visual: (sc) => {
        serverCard(sc, { x: col(1), y: 280, w: span(5), name: `${fw(n.from)} (before)`, request: n.sample.request, code: n.sample.status, word: 'OK' });
        (all ? eq : neq)(sc, 640, 390, 96);
        serverCard(sc, { x: col(8), y: 280, w: span(5), name: `${fw(n.to)} (after)`, request: n.sample.request, code: n.sample.status, word: 'OK' });
        sc.text(`${n.requests} requests, ${n.tables} database tables, ${n.access} access rules`, { type: 'body', size: 19, x: col(1), y: 522, fill: 'mute', role: 'body' });
        return { x: col(1), y: 280, w: 1152, bottom: 526 };
      },
      band: all ? { title: 'Works the same.', num: `${n.pass} of ${n.total} checks match` } : null,
      allPass: all,
    };
  },
  'backend-email': (d) => {
    const e = d.email;
    return {
      name: 'backend-email',
      layout: 't',
      headline: ['Right email.', 'Wrong person.'],
      visual: (sc) => {
        messageCard(sc, { x: col(1), y: 290, w: span(5), name: 'Laravel (before)', rows: [['To', e.before.to], ['Subject', e.before.subject]], count: e.before.count, countWord: e.before.count === 1 ? 'email sent' : 'emails sent' });
        neq(sc, 640, 400, 96);
        messageCard(sc, { x: col(8), y: 290, w: span(5), name: 'Express (after)', rows: [['To', e.after.to, e.after.to !== e.before.to], ['Subject', e.after.subject, e.after.subject !== e.before.subject]], count: e.after.count, countWord: e.after.count === 1 ? 'email sent' : 'emails sent' });
        return { x: col(1), y: 290, w: 1152, bottom: 500 };
      },
      foot: 'A mistake planted on purpose. Caught.',
      allPass: false,
      difference: true,
    };
  },
  'how-it-works': (d) => {
    const s = d.ios.summary;
    const all = s.pass === s.total;
    return {
      name: 'how-it-works',
      layout: 't',
      headline: ['How it works.'],
      visual: (sc) => {
        const steps = [
          ['Rewrite it.', 'Any framework to any other.'],
          ['Run both.', 'The old and the new, side by side, same data.'],
          ['Read one answer.', 'A pass, or every difference with its place.'],
        ];
        steps.forEach(([title, text], i) => {
          const x = col(1 + 4 * i);
          sc.rect(x, 184, span(4), 3, { role: 'rule' });
          sc.text(String(i + 1), { type: 'display', size: 144, x, y: 310, role: 'figure', optical: true });
          sc.text(title, { type: 'display', size: 34, x, y: 362, role: 'title', optical: true });
          para(sc, wrap(text, span(4) - 8, 'body', 19), { x, y: 540, size: 19 });
        });
        // 1: the two names
        sc.text('Expo', { type: 'label', size: 28, x: col(1), y: 440, role: 'label' });
        sc.text('SwiftUI', { type: 'label', size: 28, x: col(1), y: 476, role: 'label' });
        // 2: two real thumbnails with the sign
        const sw = 46;
        const A = phone(sc, 'round', iosShot('today', 'original'), { x: col(5), y: 384, sw, bands: d.iosBands, flat: d.iosBands.flat });
        phone(sc, 'round', iosShot('today', 'native'), { x: col(5) + A.W + 92, y: 384, sw, bands: d.iosBands, flat: d.iosBands.flat });
        (all ? eq : neq)(sc, col(5) + A.W + 46, 384 + A.H / 2, 40);
        // 3: the one answer
        terminalCard(sc, { x: col(9), y: 384, w: span(4), lines: ['$ rwa prove today', all ? 'PASS  looks the same' : 'FAIL  see the marked spot'] });
        return { x: col(1), y: 184, w: 1152, bottom: 545 };
      },
      allPass: all,
    };
  },
  'trust-card': (d) => {
    const t = d.trust;
    return {
      name: 'trust-card',
      layout: 't',
      headline: ['We test the', 'checker too.'],
      visual: (sc) => {
        const figs = [
          [`${t.real.caught}/${t.real.defects}`, ['real mistakes', 'caught']],
          [`${t.planted.caught}/${t.planted.trials}`, ['planted bugs', 'caught']],
          [String(t.clean.falseAlarms), ['false alarms on', `${t.clean.pairs} matching screens`]],
        ];
        const size = Math.min(144, fitSize(figs.map((f) => f[0]), span(4), [144, 128, 112, 96]));
        figs.forEach(([big, lines], i) => {
          const x = col(1 + 4 * i);
          sc.rect(x, 290, span(4), 3, { role: 'rule' });
          sc.text(big, { type: 'display', size, x, y: 300 + size * 0.78, role: 'figure', optical: true });
          para(sc, lines, { x, y: 300 + size * 0.78 + 40, size: 21, type: 'label', lh: 1.2, role: 'label' });
        });
        return { x: col(1), y: 290, w: 1152, bottom: 520 };
      },
      foot: 'Every miss is listed in the repository.',
      allPass: null,
    };
  },
  'pack-vue-to-react': (d) => {
    const v = d.vue;
    const all = v.pass === v.pages;
    const route = v.route(`${v.shown}@desktop-1280`).replace(/^\/#/, '');
    return {
      name: 'pack-vue-to-react',
      pack: 'vue-to-react',
      verdict: true,
      layout: 't',
      headline: [`${fw(v.from)} to ${fw(v.to)}. Same pages.`],
      visual: (sc, cls = {}) => {
        label(sc, `${fw(v.from)} (before)`, col(1), 192);
        label(sc, `${fw(v.to)} (after)`, col(8), 192);
        const A = browser(sc, v.img(v.shown, 'original'), { x: col(1), y: 204, w: span(5), route });
        browser(sc, v.img(v.shown, 'port'), { x: col(8), y: 204, w: span(5), route, cls: cls.right });
        (all ? eq : neq)(sc, 640, 204 + A.H / 2, 96, { cls: cls.sign });
        return { x: col(1), y: 204, w: 1152, bottom: 204 + A.H };
      },
      band: all ? { title: 'Looks the same.', num: `${v.pass} of ${v.pages} pages match${v.sizes > 1 ? ', at desktop and phone size' : ''}` } : null,
      allPass: all,
    };
  },
  'pack-react-web-to-expo': (d) => {
    const w = d.web;
    const g = w.gate;
    const pass1 = w.first.filter((s) => s.verdict === 'PASS').length;
    // Experimental pack: no verdict, no "match", no "=". The pack's gate is the pre-registered runs on samples 3 and 4;
    // sample 1 (the one the checker was tuned on) is shown only as what it is.
    const states = `${g.habit.pass} of ${g.habit.total} and ${g.todomvc.pass} of ${g.todomvc.total}`;
    const gateFailed = g.habit.pass < g.habit.total || g.todomvc.pass < g.todomvc.total;
    return {
      name: 'pack-react-web-to-expo',
      pack: 'react-web-to-expo',
      verdict: false,
      layout: 'split',
      headline: ['Web app to', 'phone app.'],
      sub: 'Experimental. A React web app rewritten in Expo and compared on a real Android phone.',
      visual: (sc) => {
        const figs = [
          [gateFailed ? 'NO-GO' : 'Open', [gateFailed ? 'Samples 3 and 4 missed the bar:' : 'Samples 3 and 4 passed:', `${states} states pass.`]],
          [`${pass1}/${w.first.length}`, ['Sample 1 only: states that pass.', 'The checker was tuned on it.']],
        ];
        figs.forEach(([big, lines], i) => {
          const y = 110 + i * 240;
          sc.rect(col(7), y, span(6), 3, { role: 'rule' });
          sc.text(big, { type: 'display', size: 144, x: col(7), y: y + 128, role: 'figure', optical: true });
          para(sc, lines, { x: col(7), y: y + 170, size: 24, type: 'label', lh: 1.2, role: 'label' });
        });
        return null;
      },
      allPass: null,
    };
  },
};
export const POSTER_NAMES = Object.keys(SPECS);

// ---------------------------------------------------------------- arrangements (base 1280 x 640)
/** SPLIT: text in columns 1-6, the picture in columns 7-12, the band 14 px under the taller device. */
function split(sc, P, { cls = {} } = {}) {
  top(sc);
  const lines = P.headline;
  const size = fitSize(lines, span(6), [80, 72, 64, 56]);
  const last = headline(sc, lines, { y: 196, size, maxW: span(6) });
  let y = last + 0.92 * size;
  if (P.figure?.big) {
    const fy = P.figure.below ? y + 120 : 530;
    const f = sc.text(P.figure.big, { type: 'display', size: 144, x: col(1), y: fy, fill: P.figure.red ? 'diff' : 'ink', role: 'figure', optical: true });
    if (P.figure.lines) para(sc, P.figure.lines, { x: f.box.x + f.box.w + 18, y: fy - 36, size: 21, lh: 1.3 });
    if (P.figure.below) para(sc, wrap(P.figure.below, span(6)), { y: fy + 60 });
  } else if (P.sub) {
    const sub = wrap(P.sub, span(6));
    para(sc, sub, { y: Math.max(y + 22, 600 - (sub.length - 1) * 21 * 1.38 - 24) });
  }
  const v = P.visual(sc, cls);
  if (P.band && v) band(sc, { x: v.x, y: v.bottom + 14, w: v.w, title: P.band.title, num: P.band.num, cls: cls.band });
  foot(sc);
}
/** T: headline over the full width, the picture under it, the band over all 12 columns at y 540..596. */
function tee(sc, P, { cls = {} } = {}) {
  top(sc);
  const lines = P.headline;
  if (lines.length === 1) headline(sc, lines, { y: 150, size: fitSize(lines, 1152, [64, 56, 48]), maxW: 1152 });
  else headline(sc, lines, { y: 178, size: fitSize(lines, 1152, [72, 64, 56]), maxW: 1152, lh: 66 / 72 });
  P.visual(sc, cls);
  if (P.band) band(sc, { x: col(1), y: 540, w: 1152, title: P.band.title, num: P.band.num, cls: cls.band });
  if (P.foot) sc.text(P.foot, { type: 'body', size: 21, x: col(1), y: 566, role: 'body' });
  foot(sc);
}

/** Copy the elements of one scene into another, scaled by s about (0, 0) and moved by (dx, dy). */
function place(dst, src, { dx, dy, s }) {
  for (const e of src.els) {
    if (e.role === 'bg') continue;
    const b = e.box;
    dst.add({ ...e, box: { x: b.x * s + dx, y: b.y * s + dy, w: b.w * s, h: b.h * s }, size: e.size ? e.size * s : e.size, maxW: e.maxW ? e.maxW * s : e.maxW, width: e.width ? e.width * s : e.width, shots: (e.shots ?? []).map((x) => ({ ...x, sw: x.sw * s })), svg: `<g transform="translate(${dx.toFixed(2)} ${dy.toFixed(2)}) scale(${s.toFixed(4)})">${e.svg}</g>` });
  }
}
/** The picture of a poster drawn on its own, and the box around everything it drew. */
function visualOnly(theme, P) {
  const v = new Scene(theme, { w: 1280, h: 640 });
  P.visual(v);
  const bs = v.els.map((e) => e.box);
  const x1 = Math.min(...bs.map((b) => b.x));
  const y1 = Math.min(...bs.map((b) => b.y));
  return { v, x1, y1, w: Math.max(...bs.map((b) => b.x + b.w)) - x1, h: Math.max(...bs.map((b) => b.y + b.h)) - y1 };
}
/** Re-break a headline into lines that fit maxW at size (a banner has room for 3 lines at most). */
function rebreak(lines, maxW, size) {
  const words = lines.join(' ').split(' ');
  const out = [];
  let cur = '';
  for (const w of words) {
    const n = cur ? `${cur} ${w}` : w;
    if (cur && width(n, 'display', size) > maxW) {
      out.push(cur);
      cur = w;
    } else cur = n;
  }
  if (cur) out.push(cur);
  return out;
}
/** BANNER (X header 1500 x 500): logotype, headline at 64 in columns 1-6, the picture in columns 8-12, the verdict as one line of label type under it. */
function bannerArr(sc, P) {
  top(sc);
  const maxW = span(6);
  let size = 64;
  let lines = P.banner ?? rebreak(P.headline, maxW, size);
  while (Math.max(...lines.map((l) => width(l, 'display', size))) > maxW || lines.length > 3) {
    size -= 4;
    lines = rebreak(P.headline, maxW, size);
  }
  headline(sc, lines, { y: 150, size, maxW });
  const V = visualOnly(sc.theme, P);
  const boxW = span(5);
  const boxH = sc.h - 96 - (P.band ? 98 : 30);
  const s = Math.min(boxW / V.w, boxH / V.h);
  const dx = col(8) + (boxW - V.w * s) / 2 - V.x1 * s;
  const dy = 96 - V.y1 * s;
  place(sc, V.v, { dx, dy, s });
  if (P.band) {
    const y = 96 + V.h * s + 34;
    const t = sc.text(verdict(P.band.title), { type: 'label', size: 22, x: col(8), y, role: 'verdict' });
    const one = t.box.w + 12 + width(P.band.num, 'label', 22) <= span(5);
    const ns = one ? 22 : Math.min(22, Math.floor((22 * span(5)) / width(P.band.num, 'label', 22)));
    sc.text(P.band.num, { type: 'label', size: ns, x: one ? t.box.x + t.box.w + 12 : col(8), y: one ? y : y + 28, fill: 'mute', role: 'number' });
  } else if (P.foot) sc.text(P.foot, { type: 'body', size: 17, x: col(8), y: 96 + V.h * s + 30, role: 'body' });
  foot(sc);
}
/** STACK (square 1080 x 1080): headline on top over all columns, the picture centred, the band at the bottom. */
function stackArr(sc, P) {
  top(sc);
  const lines = P.banner ?? P.headline;
  const size = fitSize(lines, 1152, [96, 88, 80, 72, 64]);
  const last = headline(sc, lines, { y: 120 + size * 0.75, size, maxW: 1152 });
  const V = visualOnly(sc.theme, P);
  const y0 = last + 60;
  const bandY = sc.h - 12 - 40 - 56 - (P.foot ? 40 : 0);
  const boxH = bandY - 40 - y0;
  const s = Math.min(1152 / V.w, boxH / V.h, 1.5);
  const dx = col(1) + (1152 - V.w * s) / 2 - V.x1 * s;
  const dy = y0 + (boxH - V.h * s) / 2 - V.y1 * s;
  place(sc, V.v, { dx, dy, s });
  if (P.band) band(sc, { x: col(1), y: bandY, w: 1152, title: P.band.title, num: P.band.num });
  if (P.foot) sc.text(P.foot, { type: 'body', size: 24, x: col(1), y: bandY + (P.band ? 100 : 40), role: 'body' });
  foot(sc);
}

/**
 * Compose one poster. size: { w, h } of the output canvas. Base sizes (1280 x 640 and the wide launch sizes) use the
 * poster's own arrangement on a 640-high grid centred in the canvas; 1500 x 500 uses the banner and 1080 x 1080 the stack.
 * Returns { scene, svg }.
 */
export function compose(name, theme, d, { w = 1280, h = 640, scale = null, cls = {}, spec = null } = {}) {
  const P = spec ?? SPECS[name](d);
  const u = w / 1280;
  const vh = h / u;
  const arr = w / h > 2.5 ? 'banner' : Math.abs(w - h) < 1 ? 'stack' : 'base';
  const sc = new Scene(theme, { w: 1280, h: arr === 'base' ? 640 : vh, scale: scale ?? (w === 1280 && h === 640 ? 2 : u), name });
  if (arr === 'banner') bannerArr(sc, P);
  else if (arr === 'stack') stackArr(sc, P);
  else (P.layout === 'split' ? split : tee)(sc, P, { cls });
  const oy = arr === 'base' ? (vh - 640) / 2 : 0;
  const bg = sc.p.paper;
  const body = `<rect width="${w}" height="${h}" fill="${bg}"/><g transform="translate(0 ${(oy * u).toFixed(2)}) scale(${u.toFixed(5)})">${sc.body()}</g>`;
  return { scene: sc, spec: P, arrangement: arr, svg: doc(w, h, body) };
}

/** Animated hero for the README and the site: the "after" phone wipes in, bar 1 then bar 2 of the "=" draw, the band wipes in from the left. */
export function heroBoard(theme, d) {
  const P = SPECS.hero(d);
  const sc = new Scene(theme, { w: 1280, h: 640, name: 'hero-board' });
  split(sc, P, { cls: { right: 'hr', sign: 'he', band: 'hb' } });
  const band = sc.els.find((e) => e.role === 'band');
  const ease = 'cubic-bezier(.2,0,0,1)';
  const k = (n, from, to, a, b, total = 7000) => `@keyframes ${n}{0%,${((a / total) * 100).toFixed(1)}%{${from}}${((b / total) * 100).toFixed(1)}%,92%{${to}}97%,100%{${from}}}`;
  const css = [
    `.hr{animation:hr 7s ${ease} infinite both}`,
    `.he1,.he2{transform-box:fill-box;transform-origin:0 50%}.he1{animation:he1 7s ${ease} infinite both}.he2{animation:he2 7s ${ease} infinite both}`,
    `.hb{transform-origin:${band.box.x}px 0;animation:hb 7s ${ease} infinite both}`,
    k('hr', 'transform:translateX(32px);opacity:0', 'transform:none;opacity:1', 300, 1100),
    k('he1', 'transform:scaleX(0)', 'transform:none', 1200, 1450),
    k('he2', 'transform:scaleX(0)', 'transform:none', 1400, 1650),
    k('hb', 'transform:scaleX(0)', 'transform:none', 1800, 2200),
    '@media (prefers-reduced-motion:reduce){.hr,.he1,.he2,.hb{animation:none!important}}',
  ].join('');
  return { scene: sc, svg: doc(1280, 640, sc.body(), { css }) };
}

/** Any pack without a committed proof: the two framework names as a two-line headline, the status word over a rule. */
export function genericPackSpec({ from, to, status }) {
  const st = status === 'verified' || status === 'stable' ? 'Verified' : 'Experimental';
  return {
    name: 'pack-card',
    layout: 't',
    headline: [`${from}`, `to ${to}.`],
    visual: (sc) => {
      sc.rect(col(1), 470, span(4), 3, { role: 'rule' });
      sc.text(st, { type: 'label', size: 24, x: col(1), y: 504, role: 'label' });
      return null;
    },
    allPass: null,
  };
}
/** The packs with a committed proof get their real poster. */
export const PACK_POSTERS = { 'expo-to-swiftui': 'pack-expo-to-swiftui', 'expo-to-compose': 'pack-expo-to-compose', 'react-web-to-expo': 'pack-react-web-to-expo', 'vue-to-react': 'pack-vue-to-react' };

/** Docs-site social card (1200 x 630): two-line headline in display 88 in columns 1-8, one sub line, the free mark 240 high in columns 10-12. */
export function ogSpec(o) {
  return {
    name: `og-${o.file}`,
    layout: 'og',
    headline: o.head,
    sub: o.sub,
  };
}
export function composeOg(o, theme = 'light') {
  const w = 1200;
  const h = 630;
  const u = w / 1280;
  const sc = new Scene(theme, { w: 1280, h: h / u, scale: u, name: `og-${o.file}` });
  top(sc);
  const size = fitSize(o.head, span(8), [88, 80, 72, 64, 56]);
  const by = 300;
  const last = headline(sc, o.head, { y: by, size, maxW: span(8) });
  para(sc, wrap(o.sub, span(8), 'body', 24), { y: last + 70, size: 24, fill: 'mute' });
  const m = 240;
  // the mark (whatever tokens.json mark.source is) sits with the bottom of its 64 box on the headline's last baseline
  const mx = col(10) + (span(3) - m) / 2;
  const my = last + (6 / 64) * m - m;
  const ink = sc.c('ink');
  sc.raw(markAt(mx, my, m, { ink }), { role: 'mark', box: { x: mx + (4 / 64) * m, y: my + (4 / 64) * m, w: (56 / 64) * m, h: (56 / 64) * m }, fills: ['ink'] });
  foot(sc);
  return { scene: sc, svg: doc(w, h, `<rect width="${w}" height="${h}" fill="${sc.p.paper}"/><g transform="scale(${u})">${sc.body()}</g>`) };
}

export const doc = (w, h, body, { css = '' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${css ? `<style>${css}</style>` : ''}${body}</svg>`;
