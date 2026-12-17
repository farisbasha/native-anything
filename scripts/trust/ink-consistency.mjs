#!/usr/bin/env node
// Reproduces every number of docs/trust/ink-consistency.md from committed files: the four Streakly Settings pairs
// (SwiftUI light, SwiftUI dark, Flutter iOS light, Flutter iOS dark), what pixelmatch counts and excuses, how many counted
// pixels are flat-to-flat, and what is left after undoing only the shared 1 px / 2 px shift of the port.
// Usage: node scripts/trust/ink-consistency.mjs [--out docs/trust/ink-consistency.json]
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { comparePngs } from '../../dist/src/modes/app/comparators/pixel.js';
import { readPng } from '../../dist/src/core/util/png.js';
import { defaultRoot } from './capture-sets.mjs';

const r = (p) => path.join(defaultRoot, p);
const LIGHT = ['#FFFFFF', '#F0F0F3', '#E0E1E6'];
const DARK = ['#000000', '#1A1B1E', '#2E3135'];
const lightOrig = 'examples/streakly-swiftui/trust/recorded/settings/original.png';
const darkOrig = 'examples/streakly-swiftui/proof-hosted/dark-49833826615/captures/settings/original.png';
// [id, original, port, flats, rows where the port is 1 px high from, 2 px high from] (segments: docs/trust/ink-consistency.md)
const PAIRS = [
  ['swiftui-light', lightOrig, 'examples/streakly-swiftui/trust/recorded/settings/native.png', LIGHT, 1070, 1575],
  ['swiftui-dark-as-recorded', darkOrig, 'examples/streakly-swiftui/proof-hosted/dark-49833826615/captures/settings/native.png', LIGHT, 1061, 1560],
  ['swiftui-dark', darkOrig, 'examples/streakly-swiftui/proof-hosted/dark-49833826615/captures/settings/native.png', DARK, 1061, 1560],
  ['flutter-ios-light', lightOrig, 'docs/trust/ink-consistency/flutter-ios-light-settings-native.png', LIGHT, 1070, 1575],
  ['flutter-ios-dark', darkOrig, 'docs/trust/ink-consistency/flutter-ios-dark-settings-native.png', DARK, 1076, 1578],
];
const hex = (x) => [1, 3, 5].map((k) => Number.parseInt(x.slice(k, k + 2), 16));
const flatIdx = (d, i, fl) => fl.findIndex(([a, b, c]) => Math.abs(d[i] - a) <= 6 && Math.abs(d[i + 1] - b) <= 6 && Math.abs(d[i + 2] - c) <= 6);

function breakdown(a, b, flats, y1) {
  const o = { scale: 3, topMaskPt: 62, bottomMaskPt: 34, flats };
  const { result, diff } = comparePngs(a, b, o);
  const fl = flats.map(hex);
  let flatToFlat = 0;
  let yellow = 0;
  let yellowBelow = 0;
  const rows = new Map();
  const w = a.width;
  for (let p = 186 * w; p < (a.height - 102) * w; p++) {
    const i = p * 4;
    const red = diff.data[i] === 255 && diff.data[i + 1] === 0 && diff.data[i + 2] === 0;
    const yel = diff.data[i] === 255 && diff.data[i + 1] === 255 && diff.data[i + 2] === 0;
    if (yel) {
      yellow++;
      if (p / w >= y1) yellowBelow++;
    }
    if (!red) continue;
    if (flatIdx(a.data, i, fl) >= 0 && flatIdx(b.data, i, fl) >= 0) flatToFlat++;
    const y = Math.floor(p / w);
    rows.set(y, (rows.get(y) ?? 0) + 1);
  }
  const longRows = [...rows.entries()].filter(([, n]) => n >= 100).sort((p, q) => p[0] - q[0]);
  const { clusters, ...rest } = result;
  return { ...rest, flatToFlat, yellow, yellowBelowShift: yellowBelow, rowsWith100PlusCounted: longRows };
}

/** The port with only the two shared segments undone: the port is 1 px high from y1 and 2 px high from y2, so original row y is port row y - 1 (y - 2). */
function undo(b, y1, y2) {
  const w = b.width;
  const c = new PNG({ width: w, height: b.height });
  b.data.copy(c.data);
  for (let y = y1; y < b.height - 102; y++) {
    const s = y - (y >= y2 ? 2 : 1);
    b.data.copy(c.data, y * w * 4, s * w * 4, (s * w + w) * 4);
  }
  return c;
}

const out = [];
for (const [id, ao, bo, flats, y1, y2] of PAIRS) {
  const a = readPng(r(ao));
  const b = readPng(r(bo));
  const before = breakdown(a, b, flats, y1);
  const after = breakdown(a, undo(b, y1, y2), flats, y1);
  out.push({ id, original: ao, port: bo, flats, shift: { onePxFrom: y1, twoPxFrom: y2 }, before, afterUndoingShift: after });
  console.log(
    `${id}: counted ${before.diffPx} (flat->flat ${before.flatToFlat}, yellow ${before.yellow}, yellow below y${y1} ${before.yellowBelowShift}) ink ${before.inkMatch} inkPx ${before.inkPx} | shift undone: counted ${after.diffPx} ink ${after.inkMatch} yellow below ${after.yellowBelowShift} | long rows ${JSON.stringify(before.rowsWith100PlusCounted)}`,
  );
}
const o = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : null;
if (o) fs.writeFileSync(o, `${JSON.stringify({ schema: 'rewrite-anything/ink-consistency@0', pairs: out }, null, 1)}\n`);
