#!/usr/bin/env node
// Re-judges every committed capture set (docs/trust/capture-sets.json) with the current judge and with the research option
// `countFlatSwaps` (docs/trust/ink-consistency.md), and reports how much of the compared area the declared flats cover in each
// capture (the flats guard). Pixel checks only (ink, cluster, surface); frames are not recomputed.
// Usage: node scripts/trust/flat-swap-rejudge.mjs [--out docs/trust/flat-swap-rejudge.json]
//        [--pair id=original.png,native.png,#flat,#flat,...]   (extra pairs, for example from a workflow artifact; 3x iPhone geometry)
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
  const off = comparePngs(a, b, o).result;
  const on = comparePngs(a, b, { ...o, countFlatSwaps: true }).result;
  const ignore = buildIgnoreMask(a.width, a.height, o);
  const fl = Array.isArray(flats) ? flats : off.flats;
  return {
    flats: fl,
    coverage: { original: coverage(a, ignore, fl), native: coverage(b, ignore, fl) },
    flatsMismatch: flatsMismatch(a, b, ignore, fl),
    off: { ink: off.inkMatch, diffPx: off.diffPx, inkPx: off.inkPx, cluster: off.largestClusterPx, verdict: pixelPass(off) ? 'pass' : 'fail' },
    flatSwaps: { ink: on.inkMatch, diffPx: on.diffPx, added: on.diffPx - off.diffPx, cluster: on.largestClusterPx, verdict: pixelPass(on) ? 'pass' : 'fail' },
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
for (let k = 0; k < args.length; k++) {
  if (args[k] !== '--pair') continue;
  const [id, spec] = args[k + 1].split('=');
  const [ao, bo, ...fl] = spec.split(',');
  rows.push({ set: 'extra', screen: id, recorded: null, ...judgeOne(readPng(ao), readPng(bo), { scale: 3, topPt: 62, bottomPt: 34 }, fl.length ? fl : 'auto') });
}
for (const r of rows)
  console.log(
    `${r.set} ${r.screen}: flats cover ${r.coverage.original}/${r.coverage.native} %${r.flatsMismatch ? ' MISMATCH' : ''} | off ${r.off.ink} ${r.off.verdict} | flat swaps +${r.flatSwaps.added} px ${r.flatSwaps.ink} ${r.flatSwaps.verdict}${r.off.verdict !== r.flatSwaps.verdict ? ' FLIP' : ''}`,
  );
if (out) fs.writeFileSync(out, `${JSON.stringify({ schema: 'rewrite-anything/flat-swap-rejudge@0', rows }, null, 1)}\n`);
