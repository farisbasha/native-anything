import type { ReportFacts, SelftestFacts } from './facts.js';
import { footer, header, panel, REPO_URL, segments } from './packs.js';
import {
  canvas,
  checkPath,
  crossPath,
  f1,
  lines,
  lockup,
  mark,
  pill,
  rect,
  type Theme,
  text,
  wrap,
} from './svg.js';

/* ---------- illustrative screen wireframes (original art, no real app UI) ---------- */

/** One abstract phone screen, 186 x 290 in its own coordinates, drawn at (x, y). Five layouts. */
export function screenArt(t: Theme, i: number, x: number, y: number, w: number): string {
  const s = w / 186;
  const bar = t.name === 'dark' ? '#E6EAF7' : '#141A33';
  const soft = t.name === 'dark' ? '#1C2243' : '#EEF0F7';
  const R = (rx: number, ry: number, rw: number, rh: number, r: number, extra: string): string =>
    rect(rx, ry, rw, rh, r, extra);
  let b = '';
  b += R(70, 10, 46, 9, 4.5, `fill="${bar}" opacity=".85"`);
  b += R(16, 34, 84, 11, 5.5, `fill="${bar}"`);
  b += `<circle cx="160" cy="40" r="10" fill="#19C37D"/>`;
  if (i === 0) {
    for (let k = 0; k < 6; k++) {
      b += R(16, 66 + k * 36, 154, 28, 8, `fill="${soft}"`);
      b += R(26, 76 + k * 36, 56 + (k % 3) * 14, 7, 3.5, `fill="${bar}" opacity=".6"`);
      b += R(136, 74 + k * 36, 24, 12, 6, `fill="#19C37D" opacity="${k % 2 ? 0.9 : 0.35}"`);
    }
  } else if (i === 1) {
    for (let k = 0; k < 3; k++) {
      b += R(
        16,
        68 + k * 52,
        154,
        38,
        9,
        `fill="none" stroke="${bar}" stroke-opacity=".35" stroke-width="2"`,
      );
      b += R(26, 82 + k * 52, 40 + k * 20, 7, 3.5, `fill="${bar}" opacity=".45"`);
    }
    for (let k = 0; k < 5; k++)
      b += `<circle cx="${30 + k * 30}" cy="236" r="10" fill="${k === 2 ? '#19C37D' : soft}"/>`;
    b += R(16, 252, 154, 28, 14, `fill="#19C37D"`);
  } else if (i === 2) {
    for (let k = 0; k < 3; k++) {
      b += R(
        16,
        66 + k * 46,
        154,
        34,
        9,
        `fill="none" stroke="${bar}" stroke-opacity=".35" stroke-width="2"`,
      );
      b += R(26, 79 + k * 46, 70 + k * 12, 7, 3.5, `fill="${bar}" opacity=".6"`);
    }
    for (let k = 0; k < 4; k++)
      b += R(16 + k * 40, 214, 34, 22, 11, `fill="${k < 2 ? '#19C37D' : soft}" opacity="${k < 2 ? 0.9 : 1}"`);
    b += R(16, 252, 154, 28, 14, `fill="#19C37D"`);
  } else if (i === 3) {
    for (let k = 0; k < 3; k++) {
      b += R(16, 66 + k * 62, 154, 52, 12, `fill="${soft}"`);
      b += `<circle cx="40" cy="${92 + k * 62}" r="12" fill="#19C37D" opacity="${k === 1 ? 0.35 : 0.95}"/>`;
      b += R(62, 82 + k * 62, 70, 8, 4, `fill="${bar}" opacity=".7"`);
      b += R(62, 98 + k * 62, 44, 6, 3, `fill="${bar}" opacity=".3"`);
    }
    b += `<circle cx="150" cy="262" r="16" fill="#19C37D"/>`;
  } else {
    b += R(16, 62, 74, 48, 11, `fill="${soft}"`);
    b += R(96, 62, 74, 48, 11, `fill="${soft}"`);
    b += R(26, 74, 30, 8, 4, `fill="#19C37D"`);
    b += R(106, 74, 30, 8, 4, `fill="#19C37D" opacity=".5"`);
    for (let k = 0; k < 7; k++)
      b += R(
        18 + k * 22,
        214 - (20 + ((k * 37) % 70)),
        14,
        20 + ((k * 37) % 70),
        4,
        `fill="#19C37D" opacity="${0.45 + (k % 3) * 0.22}"`,
      );
    for (let k = 0; k < 14; k++)
      b += `<circle cx="${26 + (k % 7) * 22}" cy="${240 + Math.floor(k / 7) * 20}" r="6" fill="${k % 4 === 0 ? soft : '#19C37D'}" opacity="${k % 4 === 0 ? 1 : 0.6}"/>`;
  }
  return `<g transform="translate(${f1(x)} ${f1(y)}) scale(${s.toFixed(4)})">${b}</g>`;
}

const BLOBS: [number, number, number, number][][] = [
  [
    [14, 64, 90, 30],
    [120, 140, 50, 40],
  ],
  [
    [14, 120, 120, 40],
    [100, 246, 70, 34],
  ],
  [
    [14, 208, 90, 30],
    [18, 250, 150, 30],
  ],
  [
    [14, 64, 154, 54],
    [120, 246, 40, 34],
  ],
  [
    [14, 60, 78, 52],
    [16, 196, 150, 50],
  ],
];

/* ---------- animated README hero ---------- */

const LOOP = 11; // seconds
const HOLD = 82; // % where the loop starts to reset

function kf(name: string, prop: string, from: string, to: string, tp: number): string {
  return `@keyframes ${name}{0%,${f1(tp)}%{${prop}:${from}}${f1(tp + 2.4)}%,${HOLD}%{${prop}:${to}}${HOLD + 6}%,100%{${prop}:${from}}}`;
}

export interface HeroOpts {
  theme: Theme;
  facts: ReportFacts;
  w?: number;
  h?: number;
  /** Static frame (no animation css): the final state. */
  still?: boolean;
}

export function hero(o: HeroOpts): string {
  const t = o.theme;
  const f = o.facts;
  const w = o.w ?? 1280;
  const h = o.h ?? 640;
  const n = f.items.length;
  const cw = 186;
  const ch = 290;
  const gap = 36;
  const x0 = (w - (n * cw + (n - 1) * gap)) / 2;
  const y0 = 160;
  const times = f.items.map((_, i) => ((1.5 + i * 0.8) / LOOP) * 100);
  let css = '';
  let body = header(t, w, undefined, 'hr');
  body += text(64, 128, 'Port it. Measure it. Turn it green.', {
    size: 38,
    weight: 700,
    fill: t.ink,
    spacing: -1,
  });
  body += text(w - 64, 128, 'A SCRIPT DECIDES, NEVER THE MODEL', {
    size: 13,
    mono: true,
    fill: t.greenText,
    spacing: 1.4,
    weight: 600,
    anchor: 'end',
  });
  f.items.forEach((it, i) => {
    const x = x0 + i * (cw + gap);
    const tp = times[i];
    const ok = it.status === 'pass';
    const fin = ok ? t.green : it.status === 'fail' ? t.red : t.amber;
    css +=
      kf(`s${i}`, 'stroke', t.red, fin, tp) +
      kf(`b${i}`, 'opacity', '1', '0', tp) +
      kf(`r${i}`, 'opacity', '1', '0', tp);
    css +=
      kf(`g${i}`, 'opacity', '0', '1', tp) +
      kf(`n1${i}`, 'opacity', '1', '0', tp) +
      kf(`n2${i}`, 'opacity', '0', '1', tp);
    css += `.s${i}{animation:s${i} ${LOOP}s linear infinite}.b${i}{animation:b${i} ${LOOP}s linear infinite}.r${i}{animation:r${i} ${LOOP}s linear infinite}.g${i}{animation:g${i} ${LOOP}s linear infinite}.n1${i}{animation:n1${i} ${LOOP}s linear infinite}.n2${i}{animation:n2${i} ${LOOP}s linear infinite}`;
    body += rect(x, y0, cw, ch, 22, `fill="${t.panel}"`);
    body += screenArt(t, i % 5, x, y0, cw);
    body += `<g class="b${i}" opacity="0">${(BLOBS[i % 5] ?? []).map(([bx, by, bw, bh]) => rect(x + bx, y0 + by, bw, bh, 6, `fill="${t.red}" opacity=".5"`)).join('')}</g>`;
    body += rect(x, y0, cw, ch, 22, `class="s${i}" fill="none" stroke="${fin}" stroke-width="3"`);
    const cx = x + cw - 6;
    const cy = y0 + 6;
    body += `<g class="g${i}"><circle cx="${f1(cx)}" cy="${f1(cy)}" r="17" fill="${fin}"/>${ok ? checkPath(cx, cy, 20, '#fff', 3.2) : crossPath(cx, cy, 11, '#fff', 3.2)}</g>`;
    body += `<g class="r${i}" opacity="0"><circle cx="${f1(cx)}" cy="${f1(cy)}" r="17" fill="${t.red}"/>${crossPath(cx, cy, 11, '#fff', 3.2)}</g>`;
    body += text(x + cw / 2, y0 + ch + 34, it.label, {
      size: 17,
      weight: 700,
      fill: t.ink,
      anchor: 'middle',
    });
    if (it.ink !== undefined && it.firstInk !== undefined) {
      body += text(x + cw / 2, y0 + ch + 58, `${it.firstInk.toFixed(1)}% ink`, {
        size: 14,
        mono: true,
        fill: t.red,
        anchor: 'middle',
        cls: `n1${i}`,
        opacity: 0,
      });
      body += text(x + cw / 2, y0 + ch + 58, `${it.ink.toFixed(1)}% ink`, {
        size: 14,
        mono: true,
        fill: ok ? t.greenText : t.amber,
        anchor: 'middle',
        cls: `n2${i}`,
      });
    }
  });
  // counter: k0..kn
  const cy = y0 + ch + 112;
  for (let k = 0; k <= n; k++) {
    const label = `${k} of ${n} screens match`;
    const col = k === n ? t.greenText : k === 0 ? t.red : t.ink;
    const a = k === 0 ? 0 : times[k - 1];
    const b = k === n ? HOLD : times[k];
    let kfs: string;
    if (k === 0)
      kfs = `0%,${f1(b)}%{opacity:1}${f1(b + 0.1)}%,${HOLD + 6}%{opacity:0}${HOLD + 6.1}%,100%{opacity:1}`;
    else if (k === n)
      kfs = `0%,${f1(a)}%{opacity:0}${f1(a + 0.1)}%,${HOLD}%{opacity:1}${HOLD + 0.1}%,100%{opacity:0}`;
    else kfs = `0%,${f1(a)}%{opacity:0}${f1(a + 0.1)}%,${f1(b)}%{opacity:1}${f1(b + 0.1)}%,100%{opacity:0}`;
    css += `@keyframes k${k}{${kfs}}.k${k}{animation:k${k} ${LOOP}s linear infinite}`;
    body += text(w / 2, cy, label, {
      size: 30,
      weight: 700,
      fill: col,
      anchor: 'middle',
      spacing: -0.5,
      cls: `k${k}`,
      opacity: k === n ? 1 : 0,
    });
  }
  body += footer(t, w, h, `${f.title} · ${f.environment}`);
  body += text(w / 2, h - 60, `numbers from ${f.source}`, {
    size: 12,
    mono: true,
    fill: t.muted,
    anchor: 'middle',
    opacity: 0.8,
  });
  const motion = o.still ? '' : `@media (prefers-reduced-motion:no-preference){${css}}`;
  return canvas({
    w,
    h,
    theme: t,
    title: 'Five screens of a rewritten app go from red to green',
    desc: `${f.title}: ${f.items.map((i) => `${i.label} ${i.firstInk?.toFixed(1)}% to ${i.ink?.toFixed(1)}%`).join(', ')}. ${f.pass} of ${f.total} pass in ${f.source}.`,
    body,
    css: motion,
  });
}

/* ---------- API poster ---------- */

export function apiPoster(
  t: Theme,
  pairs: { old: string; neu: string; f: ReportFacts }[],
  w = 1280,
  h = 640,
): string {
  let body = header(t, w, 'experimental', 'api');
  body += text(64, 150, 'API MODE · ONE SPEC, THREE BACKENDS', {
    size: 14,
    mono: true,
    fill: t.greenText,
    spacing: 1.4,
    weight: 600,
  });
  body += text(64, 228, 'Identical backends', { size: 60, weight: 700, fill: t.ink, spacing: -1.5 });
  body += text(64, 298, "that aren't.", { size: 60, weight: 700, fill: t.green, spacing: -1.5 });
  body += lines(
    64,
    352,
    wrap(
      'Same public API, same corpus, each side reset to a clean state. We diff responses, database state, side effects and access.',
      20,
      540,
    ),
    30,
    { size: 20, fill: t.muted },
  );
  // illustrative strip: same status, different state
  const sx = 64;
  const sy = 470;
  body += rect(sx, sy, 560, 84, 12, `fill="${t.panel}" stroke="${t.border}" stroke-width="1.5"`);
  body += text(sx + 20, sy + 26, 'DELETE /api/articles/:slug', {
    size: 13,
    mono: true,
    fill: t.ink,
    weight: 600,
  });
  for (const [k, [who, what]] of [
    ['gin', 'row kept, marked deleted'],
    ['express', 'row removed'],
  ].entries()) {
    const ry = sy + 50 + k * 20;
    body += text(sx + 20, ry, who, { size: 13, mono: true, fill: t.muted });
    body += text(sx + 110, ry, '204', { size: 13, mono: true, fill: t.greenText });
    body += text(sx + 160, ry, what, { size: 13, mono: true, fill: t.muted });
  }
  body += text(sx + 540, sy + 26, 'ILLUSTRATIVE', {
    size: 11,
    mono: true,
    fill: t.muted,
    anchor: 'end',
    spacing: 1,
  });
  const px = 700;
  const pw = w - 64 - px;
  body += panel(t, px, 110, pw, h - 110 - 76);
  const rowH = (h - 110 - 76) / pairs.length;
  pairs.forEach((p, i) => {
    const y = 110 + i * rowH;
    if (i)
      body += `<path d="M${px + 28} ${f1(y)} H${px + pw - 28}" stroke="${t.border}" stroke-width="1.5"/>`;
    body += text(px + 28, y + 44, `${p.old}  →  ${p.neu}`.toUpperCase(), {
      size: 12,
      mono: true,
      fill: t.muted,
      spacing: 1,
    });
    body += text(px + 28, y + 110, String(p.f.pass), { size: 72, weight: 700, fill: t.ink });
    const nw = String(p.f.pass).length * 41;
    body += text(px + 36 + nw, y + 110, `of ${p.f.total} requests identical`, { size: 22, fill: t.muted });
    body += segments(t, px + 28, y + 134, pw - 56, 16, p.f);
    body += text(px + 28, y + 176, `${p.f.fail} differ · ${p.f.candidate + p.f.close} close or candidate`, {
      size: 13,
      mono: true,
      fill: t.muted,
    });
  });
  const nf = pairs[0].f.noise;
  const noise =
    nf?.status === 'measured' ? `noise floor ${nf.differing} of ${nf.total}` : 'noise floor not measured';
  body += footer(
    t,
    w,
    h,
    `Numbers read from ${pairs.map((p) => p.f.source.split('/').slice(-2, -1)[0]).join(' and ')} reports in examples/api-realworld · ${noise}`,
  );
  return canvas({
    w,
    h,
    theme: t,
    title: 'Identical backends that are not',
    desc: pairs.map((p) => `${p.old} to ${p.neu}: ${p.f.pass} of ${p.f.total} requests identical`).join('. '),
    body,
  });
}

/* ---------- trust card poster ---------- */

export function trustPoster(t: Theme, s: SelftestFacts, w = 1280, h = 640): string {
  let body = header(t, w, undefined, 'tr');
  body += text(64, 150, 'TRUST · THE JUDGE IS TESTED TOO', {
    size: 14,
    mono: true,
    fill: t.greenText,
    spacing: 1.4,
    weight: 600,
  });
  body += text(64, 228, 'How good is', { size: 60, weight: 700, fill: t.ink, spacing: -1.5 });
  body += text(64, 298, 'the judge?', { size: 60, weight: 700, fill: t.green, spacing: -1.5 });
  body += lines(
    64,
    352,
    wrap(
      'We plant defects on purpose in recorded captures and count what it catches. Misses are listed, not hidden.',
      20,
      540,
    ),
    30,
    { size: 20, fill: t.muted },
  );
  const missed = s.missed.slice(0, 4).join(', ');
  body += lines(
    64,
    470,
    wrap(`Misses include ${missed} and ${Math.max(0, s.missed.length - 4)} more.`, 13, 560, true),
    20,
    { size: 13, mono: true, fill: t.muted },
  );
  const px = 700;
  const pw = w - 64 - px;
  const ph = h - 110 - 76;
  body += panel(t, px, 110, pw, ph);
  const cx = px + 150;
  const cy = 110 + 160;
  const r = 90;
  const circ = 2 * Math.PI * r;
  const frac = s.planted.catchRate / 100;
  body += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${t.faint}" stroke-opacity=".4" stroke-width="18"/>`;
  body += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${t.green}" stroke-width="18" stroke-linecap="round" stroke-dasharray="${f1(circ * frac)} ${f1(circ)}" transform="rotate(-90 ${cx} ${cy})"/>`;
  body += text(cx, cy + 10, `${s.planted.catchRate}%`, {
    size: 44,
    weight: 700,
    fill: t.ink,
    anchor: 'middle',
    spacing: -1,
  });
  body += text(cx, cy + 36, 'caught', { size: 15, fill: t.muted, anchor: 'middle' });
  body += text(cx, cy + r + 40, `${s.planted.caught} of ${s.planted.trials} planted defects`, {
    size: 15,
    mono: true,
    fill: t.ink,
    anchor: 'middle',
    weight: 600,
  });
  const rx = px + 290;
  const stats: [string, string][] = [
    [String(s.planted.mutations), 'defect types'],
    [String(s.fullyCaught), 'caught on every screen they apply to'],
  ];
  stats.forEach(([v, l], i) => {
    body += text(rx, cy - 40 + i * 78, v, { size: 40, weight: 700, fill: t.ink });
    body += lines(rx, cy - 14 + i * 78, wrap(l, 14, pw - 290 - 20), 18, { size: 14, fill: t.muted });
  });
  const boxes: [string, string, boolean][] = [
    [`${s.benign.falseAlarms}/${s.benign.trials}`, 'benign probes flagged', false],
    [`${s.clean.falseAlarms}/${s.clean.pairs}`, 'clean pairs flagged', true],
    [`${s.real.caught}/${s.real.defects}`, 'real defects found', true],
  ];
  const bw = (pw - 56 - 24) / 3;
  boxes.forEach(([v, l, good], i) => {
    const bx = px + 28 + i * (bw + 12);
    const by = 110 + ph - 128;
    body += rect(bx, by, bw, 84, 12, `fill="none" stroke="${t.border}" stroke-width="1.5"`);
    body += text(bx + 14, by + 36, v, {
      size: 26,
      mono: true,
      weight: 700,
      fill: good ? t.greenText : t.amber,
    });
    body += lines(bx + 14, by + 58, wrap(l, 12, bw - 24), 15, { size: 12, fill: t.muted });
  });
  body += text(
    px + 28,
    110 + ph - 20,
    `Noise floor: ${s.noiseStatus === 'measured' ? 'measured' : 'not measured yet'}`,
    { size: 12, mono: true, fill: t.muted },
  );
  body += footer(t, w, h, `Numbers read from ${s.source} · ${s.fixture}`);
  return canvas({
    w,
    h,
    theme: t,
    title: 'Trust card: how many planted defects the judge catches',
    desc: `${s.planted.caught} of ${s.planted.trials} planted defects caught (${s.planted.catchRate}%), ${s.benign.falseAlarms} of ${s.benign.trials} benign probes flagged, ${s.real.caught} of ${s.real.defects} real defects found.`,
    body,
  });
}

/* ---------- social preview, launch sizes, docs OG ---------- */

export interface SocialOpts {
  theme: Theme;
  w: number;
  h: number;
  facts: ReportFacts;
  eyebrow?: string;
  /** Headline lines. */
  head?: [string, string];
  sub?: string;
  /** 'cards' shows the five proven screens; 'mark' a large mark (docs OG). */
  art?: 'cards' | 'mark';
  withProof?: boolean;
}

export function social(o: SocialOpts): string {
  const t = o.theme;
  const wide = o.w / o.h > 1.4;
  // wide posters are laid out on a 1280-wide canvas and scaled up
  const S = wide ? o.w / 1280 : 1;
  const w = o.w / S;
  const h = o.h / S;
  const head = o.head ?? ['Rewrite it with any agent.', 'Prove it still works.'];
  const sub =
    o.sub ??
    'The open proof layer for rewrites. A script compares the old and the new app or backend, and tells your agent what to fix.';
  const px = wide ? 72 : 64;
  const lk = lockup(t, px, wide ? 56 : 56, wide ? 52 : 56, 'so');
  let body = lk.svg;
  const longest = Math.max(head[0].length, head[1].length);
  const colW = wide ? (o.art === 'mark' ? w * 0.52 : w - px - (5 * 98 + 4 * 14) - px - 44) : w - 2 * px;
  const hs = Math.min(wide ? 64 : 78, Math.floor(colW / (longest * 0.52)));
  const hy = wide ? h * 0.47 : 270;
  if (o.eyebrow)
    body += text(px, hy - hs - 10, o.eyebrow.toUpperCase(), {
      size: 14,
      mono: true,
      fill: t.greenText,
      spacing: 1.6,
      weight: 600,
    });
  body += text(px, hy + hs * 0.2, head[0], { size: hs, weight: 700, fill: t.ink, spacing: -hs * 0.03 });
  body += text(px, hy + hs * 1.3, head[1], { size: hs, weight: 700, fill: t.green, spacing: -hs * 0.03 });
  const subW = wide ? colW : w - 2 * px;
  const subS = wide ? 22 : 26;
  const subLines = wrap(sub, subS, subW).slice(0, 4);
  const sy = hy + hs * 1.3 + 52;
  body += lines(px, sy, subLines, subS * 1.45, { size: subS, fill: t.muted });
  if (o.art === 'mark') {
    const ms = wide ? h * 0.62 : w * 0.5;
    body += mark(t, wide ? w - ms - 90 : (w - ms) / 2, wide ? (h - ms) / 2 : h - ms - 90, ms, 'big');
  } else {
    const n = o.facts.items.length;
    const cw = wide ? 98 : Math.floor((w - 2 * px - (n - 1) * 16) / n);
    const ch = cw * (290 / 186);
    const gap = wide ? 14 : 16;
    const total = n * cw + (n - 1) * gap;
    const ax = wide ? w - px - total : px;
    const ay = wide ? (h - ch) / 2 - 24 : h - ch - 170;
    o.facts.items.forEach((it, i) => {
      const x = ax + i * (cw + gap);
      const ok = it.status === 'pass';
      body += rect(x, ay, cw, ch, 14, `fill="${t.panel}"`) + screenArt(t, i % 5, x, ay, cw);
      body += rect(x, ay, cw, ch, 14, `fill="none" stroke="${ok ? t.green : t.amber}" stroke-width="2.5"`);
      const cx = x + cw - 4;
      body += `<circle cx="${f1(cx)}" cy="${f1(ay + 4)}" r="${wide ? 11 : 15}" fill="${ok ? t.green : t.amber}"/>${checkPath(cx, ay + 4, wide ? 13 : 18, '#fff', wide ? 2.4 : 3)}`;
    });
    if (o.withProof !== false) {
      const label = `${o.facts.pass} of ${o.facts.total} screens pass`;
      const p = pill(t, ax, ay + ch + 30, label.toUpperCase(), {
        fill: t.green,
        color: t.onGreen,
        size: wide ? 13 : 16,
      });
      body += p.svg;
      body += text(ax + p.width + 14, ay + ch + 30 + (wide ? 20 : 24), 'Streakly, React Native to SwiftUI', {
        size: wide ? 13 : 16,
        mono: true,
        fill: t.muted,
      });
    }
  }
  body += text(px, h - 36, REPO_URL, { size: 14, mono: true, fill: t.muted });
  return canvas({
    w: o.w,
    h: o.h,
    theme: t,
    title: 'rewrite-anything: rewrite with any agent, prove it still works',
    desc: `${head.join(' ')} ${sub}`,
    body: S === 1 ? body : `<g transform="scale(${S.toFixed(4)})">${body}</g>`,
  });
}
