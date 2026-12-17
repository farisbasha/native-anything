#!/usr/bin/env node
// Re-judges every committed capture set (docs/trust/capture-sets.json) with the current judge and with the research option
// `countFlatSwaps` (docs/trust/ink-consistency.md), and reports how much of the compared area the declared flats cover in each
// capture (the flats guard). Pixel checks only (ink, cluster, surface); frames are not recomputed.
// Usage: node scripts/trust/flat-swap-rejudge.mjs [--out docs/trust/flat-swap-rejudge.json]
import fs from 'node:fs';
import path from 'node:path';
import { buildIgnoreMask, comparePngs, dominantColors } from '../../dist/src/modes/app/comparators/pixel.js';
import { readPng } from '../../dist/src/core/util/png.js';
import { capturePath, coveredScreens, defaultRoot, loadManifest, pixelPass, recordedResults } from './capture-sets.mjs';

const args = process.argv.slice(2);
const root = defaultRoot;
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;
const hex = (x) => [1, 3, 5].map((k) => Number.parseInt(x.slice(k, k + 2), 16));
const TOL = 6;

/** Share (%) of the unmasked area of `img` that is within the flat tolerance of a declared flat. */
function coverage(img, ignore, flats) {
  const f = flats.map(hex);
  let n = 0;
  let t = 0;
  for (let p = 0; p < ignore.length; p++) {
    if (ignore[p]) continue;
    t++;
    const i = p * 4;
    if (f.some(([r, g, b]) => Math.abs(img.data[i] - r) <= TOL && Math.abs(img.data[i + 1] - g) <= TOL && Math.abs(img.data[i + 2] - b) <= TOL)) n++;
  }
  return Math.round((1000 * n) / Math.max(1, t)) / 10;
}

/** The guard: true when no declared flat is within the tolerance of a dominant colour (>= 10 %) of either capture. */
function flatsMismatch(a, b, ignore, flats) {
  const dom = [...dominantColors(a, ignore, 0.1), ...dominantColors(b, ignore, 0.1)].map(hex);
  return !flats.map(hex).some((f) => dom.some((d) => d.every((v, k) => Math.abs(v - f[k]) <= TOL)));
}

function judgeOne(a, b, g, flats) {
  const o = { scale: g.scale, topMaskPt: g.topPt, bottomMaskPt: g.bottomPt, flats };
  const offRun = comparePngs(a, b, o);
  const off = offRun.result;
  const onRun = comparePngs(a, b, { ...o, countFlatSwaps: true });
  const on = onRun.result;
  // added pixels: red with the option, not red without it; sorted by the horizontal run they belong to
  const isRed = (d, i) => d[i] === 255 && d[i + 1] === 0 && d[i + 2] === 0;
  const w = a.width;
  const runs = { long: 0, short: 0 };
  let maxLevel = 0;
  const levels = { from7to15: 0, from16to30: 0, above30: 0 };
  for (let y = 0; y < a.height; y++) {
    let x = 0;
    while (x < w) {
      const i = (y * w + x) * 4;
      if (!(isRed(onRun.diff.data, i) && !isRed(offRun.diff.data, i))) {
        x++;
        continue;
      }
      let e = x;
      while (e < w) {
        const j = (y * w + e) * 4;
        if (!(isRed(onRun.diff.data, j) && !isRed(offRun.diff.data, j))) break;
        const lv = Math.max(Math.abs(a.data[j] - b.data[j]), Math.abs(a.data[j + 1] - b.data[j + 1]), Math.abs(a.data[j + 2] - b.data[j + 2]));
        maxLevel = Math.max(maxLevel, lv);
        if (lv <= 15) levels.from7to15++;
        else if (lv <= 30) levels.from16to30++;
        else levels.above30++;
        e++;
      }
      if (e - x >= 20) runs.long += e - x;
      else runs.short += e - x;
      x = e;
    }
  }
  const ignore = buildIgnoreMask(a.width, a.height, o);
  const fl = Array.isArray(flats) ? flats : off.flats;
  return {
    flats: fl,
    coverage: { original: coverage(a, ignore, fl), native: coverage(b, ignore, fl) },
    flatsMismatch: flatsMismatch(a, b, ignore, fl),
    off: { ink: off.inkMatch, diffPx: off.diffPx, inkPx: off.inkPx, cluster: off.largestClusterPx, verdict: pixelPass(off) ? 'pass' : 'fail' },
    flatSwaps: { ink: on.inkMatch, diffPx: on.diffPx, added: on.diffPx - off.diffPx, addedInRowRunsOf20PlusPx: runs.long, addedInShorterRuns: runs.short, addedLevelDifference: levels, addedMaxLevelDifference: maxLevel, cluster: on.largestClusterPx, verdict: pixelPass(on) ? 'pass' : 'fail' },
  };
}

const rows = [];
const manifest = loadManifest(root, path.join(root, 'docs/trust/capture-sets.json'));
for (const set of manifest.sets) {
  const { byId, report } = recordedResults(root, set);
  const flats = set.flats ?? report.comparator?.flats;
  for (const screen of coveredScreens(root, set)) {
    const a = readPng(capturePath(root, set, screen, 'original'));
    const b = readPng(capturePath(root, set, screen, 'native'));
    rows.push({ set: set.id, screen, recorded: byId.get(screen)?.status, ...judgeOne(a, b, set.geometry, flats) });
  }
}
// Pairs that are not a capture set: the Flutter port on iOS (docs/trust/ink-consistency/) and the hosted SwiftUI dark
// Settings with the dark flats its own dark config declares.
const LIGHT = ['#FFFFFF', '#F0F0F3', '#E0E1E6'];
const DARK = ['#000000', '#1A1B1E', '#2E3135'];
const lightOrig = 'examples/streakly-swiftui/trust/recorded/settings/original.png';
const darkOrig = 'examples/streakly-swiftui/proof-hosted/dark-49833826615/captures/settings/original.png';
const extra = [
  ['flutter-ios-light-settings', lightOrig, 'docs/trust/ink-consistency/flutter-ios-light-settings-native.png', LIGHT],
  ['flutter-ios-dark-settings', darkOrig, 'docs/trust/ink-consistency/flutter-ios-dark-settings-native.png', DARK],
  ['swiftui-hosted-dark-settings-dark-flats', darkOrig, 'examples/streakly-swiftui/proof-hosted/dark-49833826615/captures/settings/native.png', DARK],
];
for (const [id, ao, bo, fl] of extra)
  rows.push({ set: 'extra', screen: id, recorded: null, ...judgeOne(readPng(path.join(root, ao)), readPng(path.join(root, bo)), { scale: 3, topPt: 62, bottomPt: 34 }, fl) });
for (const r of rows)
  console.log(
    `${r.set} ${r.screen}: flats cover ${r.coverage.original}/${r.coverage.native} %${r.flatsMismatch ? ' MISMATCH' : ''} | off ${r.off.ink} ${r.off.verdict} | flat swaps +${r.flatSwaps.added} px (${r.flatSwaps.addedInRowRunsOf20PlusPx} in row runs >= 20 px, max level ${r.flatSwaps.addedMaxLevelDifference}) ${r.flatSwaps.ink} ${r.flatSwaps.verdict}${r.off.verdict !== r.flatSwaps.verdict ? ' FLIP' : ''}`,
  );
if (out) fs.writeFileSync(out, `${JSON.stringify({ schema: 'rewrite-anything/flat-swap-rejudge@0', rows }, null, 1)}\n`);
