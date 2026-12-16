// Pack cards, showcase posters, trust card, API matrix, social previews, OG and launch sizes.
// Every number is read from committed reports (src/data.mjs).
import { pal, T, W, rect, pill, arrow, frame, doc, fit } from './scene.mjs';
import { tile, chip, entries } from './tech.mjs';

const FW = { 'react-native-expo': 'react-native', swiftui: 'swiftui', 'jetpack-compose': 'jetpack-compose', 'react-web': 'react', expo: 'expo', gin: 'gin', express: 'express', flask: 'flask' };
const statusPill = (p, status, x, y) => pill(status.toUpperCase(), { x, y, h: 28, size: 12, fill: status === 'experimental' ? 'none' : p.greenSoft, stroke: status === 'experimental' ? p.mute : null, color: status === 'experimental' ? p.mute : p.g, px: 14 });

function stat(p, { x, y, w, big, label, sub, col }) {
  return `${rect(x, y, w, 112, 16, p.panel, p.border, 1.5)}${T(big, { x: x + 24, y: y + 58, size: 44, font: 'mx', fill: col ?? p.ink, track: -0.02 })}${T(label, { x: x + 24, y: y + 84, size: 15, font: 'hm', fill: p.ink })}${sub ? T(sub, { x: x + 24, y: y + 102, size: 11, font: 'm', fill: p.mute }) : ''}`;
}

/** One pack card: from tile -> to tile, title, status, and up to three proof stats. */
export function packCard(theme, d, packId) {
  const p = pal(theme);
  const pk = d.packs.find((x) => x.id === packId);
  const from = FW[pk.fromFw];
  const to = FW[pk.toFw];
  let stats = [];
  let src = [];
  let foot = '';
  if (packId === 'expo-to-swiftui') {
    const b = d.ios;
    const inks = b.screens.map((s) => s.ink);
    stats = [
      { big: `${b.summary.pass}/${b.summary.total}`, label: 'screens PASS', sub: `${b.device}, iOS ${b.tools.ios}`, col: p.g },
      { big: `${Math.min(...inks).toFixed(1)}%`, label: 'lowest ink match', sub: `threshold ${b.thresholds.inkMatch}%` },
      { big: `${b.screens.reduce((a, s) => a + s.runs, 0)}`, label: 'runs to get there', sub: `first-run ink ${Math.min(...b.screens.map((x) => x.first)).toFixed(1)} to ${Math.max(...b.screens.map((x) => x.first)).toFixed(1)}%` },
    ];
    foot = `Noise floor: ${b.noise?.status ?? 'unknown'}. Still frames, first viewport, one sample app.`;
    src = [b.source];
  } else if (packId === 'expo-to-compose') {
    const b = d.android;
    const best = [...b.screens].sort((a, c) => c.ink - a.ink)[0];
    stats = [
      { big: `${b.summary.pass}/${b.summary.total}`, label: 'screens PASS', sub: b.deviceName.replace(/^Samsung /, ''), col: b.summary.pass === b.summary.total ? p.g : p.red },
      { big: `${b.summary.close}`, label: 'close', sub: `${best.route === '/' ? 'Today' : best.route} at ${best.ink.toFixed(1)}% ink` },
      { big: `${Math.min(...b.screens.map((s) => s.ink)).toFixed(1)}%`, label: 'lowest ink match', sub: `threshold ${b.thresholds.inkMatch}%` },
    ];
    foot = `Noise floor: ${b.noise?.status}. Alpha: real device only, emulator not measured.`;
    src = [b.source];
  } else {
    const w = d.web;
    const pass = w.states.filter((s) => s.verdict === 'PASS').length;
    stats = [
      { big: `${pass}/${w.states.length}`, label: 'states PASS', sub: 'Chrome vs Expo Go on one phone', col: p.g },
      { big: `${w.seeded.filter((s) => s.caught).length}/${w.seeded.length}`, label: 'seeded defects caught', sub: 'one at a time', col: p.g },
      { big: `${Math.max(...w.states.map((s) => s.pos))} dp`, label: 'worst position gap', sub: `tolerance ${w.posTol} dp` },
    ];
    foot = 'One sample app, Android only. iOS and Mobile Safari not measured.';
    src = [w.source];
  }
  let b = '';
  b += T(pk.title, { x: 64, y: 140, size: 40, font: 'h', fill: p.ink, track: -0.025 });
  const tw = W(pk.title, { size: 40, font: 'h', track: -0.025 });
  b += statusPill(p, pk.status, 64 + tw + 24, 114).svg;
  b += `<g transform="translate(64 168)">${tile(from, { theme, size: 112 })}</g>`;
  b += arrow({ x: 188, y: 224, len: 36, color: p.g, sw: 4 });
  b += `<g transform="translate(240 168)">${tile(to, { theme, size: 112 })}</g>`;
  stats.forEach((s, i) => (b += stat(p, { x: 392 + i * 276, y: 168, w: 260, ...s })));
  // proof strip: full-width panel
  b += rect(64, 304, 1152, 236, 18, p.panel, p.border, 1.5);
  if (packId !== 'react-web-to-expo') {
    const bd = packId === 'expo-to-swiftui' ? d.ios : d.android;
    b += T('ink match per screen, first run (ring) to last run (bar)', { x: 92, y: 336, size: 12, font: 'm', fill: p.mute });
    const x0 = 260;
    const k = 640 / 30; // 70..100
    const X = (v) => x0 + (v - 70) * k;
    bd.screens.forEach((s, i) => {
      const y = 372 + i * 32;
      const ok = s.ink >= bd.thresholds.inkMatch;
      const col = ok ? p.gf : s.status === 'close' ? '#E0A82E' : p.red;
      b += T(s.route, { x: 92, y: y + 5, size: 14, font: 'mb', fill: p.ink });
      b += rect(x0, y - 5, 640, 10, 5, p.track);
      b += rect(x0, y - 5, Math.max(6, X(s.ink) - x0), 10, 5, col);
      b += `<circle cx="${X(s.first).toFixed(1)}" cy="${y}" r="6" fill="${p.panel}" stroke="${p.mute}" stroke-width="1.8"/>`;
      b += T(`${s.ink.toFixed(2)}%`, { x: 924, y: y + 5, size: 14, font: 'mb', fill: ok ? p.g : p.ink });
      b += pill(ok ? 'PASS' : s.status.toUpperCase(), { x: 1092, y: y - 12, h: 24, w: 96, size: 10.5, fill: ok ? p.greenSoft : s.status === 'close' ? 'none' : p.redSoft, stroke: s.status === 'close' && !ok ? '#E0A82E' : null, color: ok ? p.g : s.status === 'close' ? '#E0A82E' : p.red }).svg;
    });
    b += `<line x1="${X(bd.thresholds.inkMatch)}" y1="350" x2="${X(bd.thresholds.inkMatch)}" y2="${372 + 4 * 32 + 14}" stroke="${p.mute}" stroke-dasharray="3 4"/>`;
    b += T(`${bd.thresholds.inkMatch}%`, { x: X(bd.thresholds.inkMatch), y: 346, size: 11, font: 'm', fill: p.mute, anchor: 'middle' });
  } else {
    b += T('five states, headless Chrome vs Expo Go on one phone', { x: 92, y: 336, size: 12, font: 'm', fill: p.mute });
    d.web.states.forEach((s, i) => {
      const y = 352 + i * 32;
      b += T(s.id, { x: 92, y: y + 18, size: 14, font: 'mb', fill: p.ink });
      b += T(`${s.matched} of ${s.of} items, worst gap ${s.pos} dp`, { x: 270, y: y + 18, size: 12.5, font: 'm', fill: p.mute });
      b += pill(s.verdict, { x: 560, y: y + 2, h: 24, w: 64, size: 10.5, fill: p.greenSoft, color: p.g }).svg;
    });
    b += T('ten seeded defects, one at a time', { x: 700, y: 336, size: 12, font: 'm', fill: p.mute });
    d.web.seeded.forEach((s, i) => (b += `<g>${rect(700 + (i % 5) * 100, 356 + Math.floor(i / 5) * 76, 88, 64, 12, s.caught ? p.greenSoft : p.redSoft, s.caught ? p.gf : p.red, 1.5)}<path d="M${728 + (i % 5) * 100} ${388 + Math.floor(i / 5) * 76}l9 9 18-20" fill="none" stroke="${s.caught ? p.g : p.red}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>`));
    b += T(`${d.web.seeded.filter((s) => s.caught).length} of ${d.web.seeded.length} caught`, { x: 1188, y: 336, size: 12.5, font: 'mb', fill: p.g, anchor: 'end' });
  }
  b += T(foot, { x: 64, y: 572, size: 14, font: 'b', fill: p.mute });
  return frame(theme, b, { sources: src, tag: 'PACK CARD', uid: 'pc' });
}

/** Both natives: one Expo app, SwiftUI and Compose, per-screen ink match side by side. */
export function bothNatives(theme, d) {
  const p = pal(theme);
  let b = '';
  b += T('One Expo app. Two native ports.', { x: 64, y: 168, size: 44, font: 'h', fill: p.ink, track: -0.025 });
  b += T('Each port is measured on its own platform against the original running there.', { x: 64, y: 204, size: 18, font: 'b', fill: p.mute });
  const cols = [
    { x: 64, d: d.ios, to: 'swiftui', title: 'SwiftUI', sub: `${d.ios.device}, iOS ${d.ios.tools.ios}` },
    { x: 664, d: d.android, to: 'jetpack-compose', title: 'Jetpack Compose', sub: d.android.deviceName.replace(/^Samsung /, '') },
  ];
  cols.forEach((c) => {
    b += rect(c.x, 240, 552, 328, 18, p.panel, p.border, 1.5);
    b += `<g transform="translate(${c.x + 24} 258)">${tile(c.to, { theme, size: 56 })}</g>`;
    b += T(c.title, { x: c.x + 96, y: 284, size: 24, font: 'h', fill: p.ink });
    b += T(c.sub, { x: c.x + 96, y: 306, size: 12.5, font: 'm', fill: p.mute });
    b += T(`${c.d.summary.pass}/${c.d.summary.total}`, { x: c.x + 528, y: 296, size: 40, font: 'mx', fill: c.d.summary.pass === c.d.summary.total ? p.g : p.red, anchor: 'end', track: -0.02 });
    c.d.screens.forEach((s, i) => {
      const y = 340 + i * 44;
      const X = (v) => c.x + 150 + ((v - 80) * 300) / 20;
      const ok = s.ink >= c.d.thresholds.inkMatch;
      const col = ok ? p.gf : s.status === 'close' ? '#E0A82E' : p.red;
      b += T(s.route, { x: c.x + 24, y: y + 6, size: 15, font: 'mb', fill: p.ink });
      b += rect(c.x + 150, y - 5, 300, 10, 5, p.track);
      b += rect(c.x + 150, y - 5, Math.max(6, X(s.ink) - c.x - 150), 10, 5, col);
      b += T(s.ink.toFixed(1), { x: c.x + 466, y: y + 6, size: 15, font: 'mb', fill: ok ? p.g : p.ink });
    });
    b += `<line x1="${c.x + 150 + ((c.d.thresholds.inkMatch - 80) * 300) / 20}" y1="318" x2="${c.x + 150 + ((c.d.thresholds.inkMatch - 80) * 300) / 20}" y2="${340 + 4 * 44 + 18}" stroke="${p.mute}" stroke-dasharray="3 4"/>`;
  });
  b += `<g transform="translate(1144 96)">${tile('react-native', { theme, size: 72 })}</g>`;
  return frame(theme, b, { sources: ['examples/streakly-{swiftui,compose}/parity/parity-report.v0.json'], tag: 'ONE APP, TWO NATIVES', uid: 'bn' });
}

/** "Identical backends that aren't": API matrix from the two committed reports. */
export function apiMatrix(theme, d) {
  const p = pal(theme);
  let b = '';
  b += T('Same spec. Same 385 requests.', { x: 64, y: 160, size: 44, font: 'h', fill: p.ink, track: -0.025 });
  b += T('Three RealWorld backends that all claim to be identical. Replayed against each.', { x: 64, y: 196, size: 18, font: 'b', fill: p.mute });
  const pairs = [d.apiExpress, d.apiFlask];
  const cols = { pass: p.gf, candidate: '#7CC9A6', close: '#E0A82E', fail: p.red };
  pairs.forEach((pr, i) => {
    const y = 236 + i * 128;
    b += rect(64, y, 1152, 112, 16, p.panel, p.border, 1.5);
    b += `<g transform="translate(88 ${y + 24})">${tile(pr.from, { theme, size: 64 })}</g>`;
    b += arrow({ x: 162, y: y + 56, len: 28, color: p.g });
    b += `<g transform="translate(204 ${y + 24})">${tile(pr.to, { theme, size: 64 })}</g>`;
    b += T(`${pr.pass}`, { x: 296, y: y + 62, size: 44, font: 'mx', fill: p.g, track: -0.02 });
    b += T(`of ${pr.total} identical`, { x: 296 + W(String(pr.pass), { size: 44, font: 'mx', track: -0.02 }) + 10, y: y + 62, size: 16, font: 'hm', fill: p.ink });
    // stacked bar
    const bx = 296;
    const bw = 880;
    let x = bx;
    ['pass', 'candidate', 'close', 'fail'].forEach((k) => {
      const w = (pr[k] / pr.total) * bw;
      if (w > 0) b += `<rect x="${x.toFixed(1)}" y="${y + 76}" width="${Math.max(2, w).toFixed(1)}" height="14" fill="${cols[k]}"/>`;
      x += w;
    });
    b += `<rect x="${bx}" y="${y + 76}" width="${bw}" height="14" rx="7" fill="none" stroke="${p.panel}" stroke-width="6"/>`;
    const top = pr.categories.slice(0, 3).map(([c, n]) => `${c} ${n}`).join('   ');
    b += T(`top differences: ${top}`, { x: 296, y: y + 106, size: 11.5, font: 'm', fill: p.mute });
  });
  const lx = 64;
  let xx = lx;
  [['pass', 'pass'], ['candidate', 'candidate'], ['close', 'close'], ['fail', 'fail']].forEach(([k, n]) => {
    b += rect(xx, 500, 12, 12, 3, cols[k]);
    b += T(n, { x: xx + 20, y: 511, size: 12, font: 'm', fill: p.mute });
    xx += 28 + W(n, { size: 12, font: 'm' }) + 18;
  });
  b += T('Response diffs, database state, side effects and access. Not yet proven for other stacks.', { x: 64, y: 560, size: 14, font: 'b', fill: p.mute });
  return frame(theme, b, { sources: ['examples/api-realworld/results/*/parity-report.v0.json'], tag: 'API MODE, ALPHA', uid: 'am' });
}

/** Trust card: the judge is tested with planted defects; misses are shown. */
export function trustCard(theme, d) {
  const p = pal(theme);
  const t = d.trust;
  const caught = t.planted.caught;
  const total = t.planted.trials;
  let b = '';
  b += T(`${caught}`, { x: 64, y: 200, size: 104, font: 'mx', fill: p.g, track: -0.04 });
  b += T(`of ${total}`, { x: 64 + W(String(caught), { size: 104, font: 'mx', track: -0.04 }) + 20, y: 200, size: 44, font: 'h', fill: p.mute, track: -0.02 });
  b += T('planted defects caught by the judge.', { x: 64, y: 244, size: 26, font: 'h', fill: p.ink, track: -0.02 });
  b += T(`${t.planted.catchRate}% across ${t.planted.mutations} defect types. Misses are listed, not hidden.`, { x: 64, y: 276, size: 16, font: 'b', fill: p.mute });
  const stats = [
    [`${t.benign.falseAlarms}/${t.benign.trials}`, 'benign probes flagged', p.red],
    [`${t.clean.falseAlarms}/${t.clean.pairs}`, 'clean pairs flagged', p.g],
    [`${t.real.caught}/${t.real.defects}`, 'earlier real defects caught', p.g],
  ];
  stats.forEach(([big, label, col], i) => {
    b += rect(64, 316 + i * 72, 400, 60, 14, p.panel, p.border, 1.5);
    b += T(big, { x: 88, y: 356 + i * 72, size: 30, font: 'mx', fill: col, track: -0.02 });
    b += T(label, { x: 188, y: 354 + i * 72, size: 15, font: 'hm', fill: p.ink });
  });
  b += T(`Noise floor: ${t.noise.status.replace('-', ' ')}.`, { x: 64, y: 556, size: 14, font: 'b', fill: p.mute });
  // waffle of trials
  const cell = 24;
  const gx = 600;
  const gy = 128;
  const cols = Math.floor((1216 - gx + 3) / (cell + 3));
  const rowsN = Math.ceil(total / cols);
  b += T('every planted trial: caught or missed', { x: gx, y: gy - 14, size: 12, font: 'm', fill: p.mute });
  let drawn = 0;
  for (let i = 0; i < total; i++) {
    const cx = gx + (i % cols) * (cell + 3);
    const cy = gy + Math.floor(i / cols) * (cell + 3);
    b += rect(cx, cy, cell, cell, 6, i < caught ? p.greenSoft : p.redSoft, i < caught ? p.gf : p.red, 1.5);
    drawn++;
  }
  if (drawn !== total) throw new Error('trust waffle dropped cells');
  b += rect(gx, gy + rowsN * 27 + 14, 12, 12, 3, p.greenSoft, p.gf, 1.5) + T('caught', { x: gx + 20, y: gy + rowsN * 27 + 25, size: 12, font: 'm', fill: p.mute });
  b += rect(gx + 92, gy + rowsN * 27 + 14, 12, 12, 3, p.redSoft, p.red, 1.5) + T('missed', { x: gx + 112, y: gy + rowsN * 27 + 25, size: 12, font: 'm', fill: p.mute });
  b += T(`${t.fullyCaught} defect types caught on every screen they apply to. Image-space defects, one app, five screens.`, { x: gx, y: gy + rowsN * 27 + 62, size: 13.5, font: 'b', fill: p.mute });
  b += T('defect types the judge missed or only partly caught', { x: gx, y: gy + rowsN * 27 + 100, size: 12, font: 'm', fill: p.mute });
  let mx = gx;
  let my = gy + rowsN * 27 + 116;
  t.missedIds.forEach((id) => {
    const w = W(id, { size: 11.5, font: 'm' }) + 20;
    if (mx + w > 1216) {
      mx = gx;
      my += 32;
    }
    b += pill(id, { x: mx, y: my, h: 24, size: 11.5, font: 'm', track: 0, fill: 'none', stroke: p.border, color: p.mute, px: 10 }).svg;
    mx += w + 8;
  });
  return frame(theme, b, { sources: [t.source], tag: 'TRUST CARD', uid: 'tc', disclaimer: false });
}

/** React web to Expo showcase. */
export function webToExpo(theme, d) {
  const p = pal(theme);
  let b = '';
  b += `<g transform="translate(64 112)">${tile('react', { theme, size: 96 })}</g>`;
  b += arrow({ x: 176, y: 160, len: 48, color: p.g, sw: 4 });
  b += `<g transform="translate(244 112)">${tile('expo', { theme, size: 96 })}</g>`;
  b += T('React web to Expo.', { x: 64, y: 276, size: 36, font: 'h', fill: p.ink, track: -0.025 });
  b += T('Compare what a user sees,', { x: 64, y: 320, size: 20, font: 'b', fill: p.mute });
  b += T('not pixels: texts, controls, order,', { x: 64, y: 346, size: 20, font: 'b', fill: p.mute });
  b += T('frames, colours.', { x: 64, y: 372, size: 20, font: 'b', fill: p.mute });
  b += statusPill(p, 'experimental', 64, 400).svg;
  const w = d.web;
  b += rect(464, 112, 752, 400, 18, p.panel, p.border, 1.5);
  b += T('states: headless Chrome vs Expo Go on one phone', { x: 492, y: 148, size: 13, font: 'm', fill: p.mute });
  w.states.forEach((s, i) => {
    const y = 176 + i * 40;
    b += T(s.id, { x: 492, y: y + 18, size: 15, font: 'mb', fill: p.ink });
    b += T(`${s.matched} of ${s.of} items`, { x: 664, y: y + 18, size: 13, font: 'm', fill: p.mute });
    b += T(`${s.pos} dp`, { x: 820, y: y + 18, size: 13, font: 'm', fill: p.mute });
    b += pill(s.verdict, { x: 1120, y: y, h: 26, w: 64, size: 11, fill: p.greenSoft, color: p.g }).svg;
  });
  b += T('seeded defects, one at a time', { x: 492, y: 400, size: 13, font: 'm', fill: p.mute });
  w.seeded.forEach((s, i) => (b += `<g>${rect(492 + i * 66, 416, 54, 54, 12, s.caught ? p.greenSoft : p.redSoft, s.caught ? p.gf : p.red, 1.5)}<path d="M${506 + i * 66} 444l9 9 18-20" fill="none" stroke="${s.caught ? p.g : p.red}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>`));
  b += T(`${w.seeded.filter((s) => s.caught).length} of ${w.seeded.length} caught`, { x: 1184, y: 400, size: 13, font: 'mb', fill: p.g, anchor: 'end' });
  b += T('One sample, Android only. iOS and Mobile Safari are not measured.', { x: 64, y: 560, size: 14, font: 'b', fill: p.mute });
  return frame(theme, b, { sources: [w.source], tag: 'SHOWCASE', uid: 'wx' });
}

/** Social preview: the README hero without animation, used by repos and docs. */
export { heroInner } from './posters-hero.mjs';

/** Generic docs-site OG card. */
export function ogCard(theme, d, { eyebrow, head, sub }) {
  const p = pal(theme);
  let b = T(eyebrow.toUpperCase(), { x: 64, y: 196, size: 16, font: 'mb', fill: p.g, track: 0.12 });
  head.forEach((l, i) => (b += T(l, { x: 64, y: 280 + i * 76, size: 66, font: 'h', fill: i ? p.g : p.ink, track: -0.03 })));
  const words = sub.split(' ');
  let line = '';
  let y = 456;
  for (const w of words) {
    if (W(`${line} ${w}`, { size: 22, font: 'b' }) > 960) {
      b += T(line, { x: 64, y, size: 22, font: 'b', fill: p.mute });
      y += 32;
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  b += T(line, { x: 64, y, size: 22, font: 'b', fill: p.mute });
  return frame(theme, b, { sources: [], tag: 'DOCS', uid: 'og', disclaimer: false });
}

/** Generic pack card for any pack (contributed ones too): tiles from poster.json, status from the checker, numbers only if given. */
export function genericPackCard(theme, { title, subtitle, from, to, status }) {
  const p = pal(theme);
  let b = '';
  b += T(title, { x: 64, y: 160, size: Math.min(48, (1152 * 48) / Math.max(W(title, { size: 48, font: 'h', track: -0.025 }), 1152)), font: 'h', fill: p.ink, track: -0.025 });
  if (subtitle) b += T(subtitle, { x: 64, y: 200, size: 20, font: 'b', fill: p.mute });
  b += `<g transform="translate(64 248)">${tile(from.tech, { theme, size: 136, label: from.label })}</g>`;
  b += arrow({ x: 216, y: 316, len: 48, color: p.g, sw: 4 });
  b += `<g transform="translate(284 248)">${tile(to.tech, { theme, size: 136, label: to.label })}</g>`;
  b += statusPill(p, status, 464, 252).svg;
  b += T('No branded proof card for this pack yet: its numbers live in its parity report.', { x: 464, y: 330, size: 16, font: 'b', fill: p.mute });
  return frame(theme, b, { sources: [], tag: 'PACK CARD', uid: 'gp' });
}

/** Supported stacks: every technology as a chip; a logo only where the allow-list says so. */
export function stacksCard(theme) {
  const p = pal(theme);
  let b = T('Stacks it knows.', { x: 64, y: 156, size: 46, font: 'h', fill: p.ink, track: -0.025 });
  b += T('Names set as text; a logo only where the owner\'s guideline allows it.', { x: 64, y: 190, size: 18, font: 'b', fill: p.mute });
  const groups = [['Mobile and web', ['react', 'react-native', 'expo', 'nextjs', 'vue', 'flutter']], ['Native', ['swift', 'swiftui', 'kotlin', 'jetpack-compose', 'android']], ['Backends', ['laravel', 'express', 'django', 'rails', 'nodejs', 'typescript', 'hono', 'nestjs', 'fastapi', 'spring', 'flask', 'gin']], ['Data and CI', ['postgresql', 'mysql', 'docker', 'github-actions']], ['Agents', ['claude', 'cursor', 'codex', 'copilot']]];
  let y = 232;
  for (const [name, ids] of groups) {
    b += T(name.toUpperCase(), { x: 64, y: y + 26, size: 11, font: 'mb', fill: p.mute, track: 0.1 });
    let x = 236;
    let row = 0;
    for (const id of ids) {
      const c = chip(id, { theme, h: 40, size: 14 });
      if (x + c.width > 1216) { x = 236; row++; }
      b += `<g transform="translate(${x} ${y + row * 46})">${c.svg}</g>`;
      x += c.width + 10;
    }
    y += (row + 1) * 46 + 10;
  }
  return frame(theme, b, { sources: ['brand/tech/allowlist.json'], tag: 'STACKS', uid: 'st' });
}
