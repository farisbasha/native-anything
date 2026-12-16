// Re-judges every committed original/native capture pair with the edge band off and on (docs/trust/aa-tolerance.md).
// Usage: node scripts/trust/aa-rejudge.mjs [--bands 0,1,2] [--out docs/trust/aa-rejudge.json] [--extra <dir>=<scale>:<top>:<bottom>,...]
// Pixel verdict only: ink / cluster / surface checks of `judge`; the frame result is not recomputed here (no hierarchies kept
// next to every capture), so `status` below is the pixel verdict and the recorded status is shown for reference.
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_THRESHOLDS } from '../../dist/src/core/scoring.js';
import { comparePngs } from '../../dist/src/modes/app/comparators/pixel.js';
import { readPng } from '../../dist/src/core/util/png.js';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const bands = opt('--bands', '0,1,2').split(',').map(Number);
const out = opt('--out', '');
const root = path.resolve(import.meta.dirname, '../..');
const flats = ['#FFFFFF', '#F0F0F3', '#E0E1E6'];
const SCREENS = ['settings', 'new', 'edit', 'today', 'habit'];

/** A set: where the pairs are, the device geometry, the recorded ink match per screen (to prove the context is right). */
const sets = [
  { id: 'swiftui-local-ios26.4', dir: 'examples/streakly-swiftui/proof/img', scale: 3, top: 62, bottom: 34, rec: 'examples/streakly-swiftui/proof/proof-report.v0.json' },
  { id: 'swiftui-hosted-dark-ios26.5', dir: 'examples/streakly-swiftui/proof-hosted/dark/img', scale: 3, top: 62, bottom: 34, rec: 'examples/streakly-swiftui/proof-hosted/dark/proof-report.v0.json' },
  { id: 'compose-a22', dir: 'examples/streakly-compose/proof/img', rec: 'examples/streakly-compose/proof/proof-report.v0.json', sweep: true },
  { id: 'compose-emulator', dir: 'examples/streakly-compose/proof-emulator/img', rec: 'packs/expo-to-compose/proof/proof-report.v0.json', sweep: true },
  { id: 'both-natives-android', dir: 'examples/streakly-both-natives/img/android', sweep: true },
  { id: 'both-natives-ios', dir: 'examples/streakly-both-natives/img/ios', scale: 3, top: 62, bottom: 34 },
  { id: 'flutter-emulator-49854046830', dir: 'examples/streakly-flutter/aa-captures', layout: 'runs', scale: 2.625, top: 32, bottom: 0 },
];
const recorded = (f) => {
  if (!f || !fs.existsSync(path.join(root, f))) return {};
  const r = JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
  return Object.fromEntries((r.results ?? []).map((x) => [x.id, { status: x.status, ink: x.metrics?.inkMatch }]));
};
const run = (a, b, scale, top, bottom, band) =>
  comparePngs(a, b, { scale, topMaskPt: top, bottomMaskPt: bottom, flats, edgeBandPx: band }).result;
const pass = (r, t = DEFAULT_THRESHOLDS) =>
  r.inkMatch >= t.inkMatch && r.largestClusterPx <= t.maxClusterPx && (r.surfaceClusterPx ?? 0) <= t.maxClusterPx;

const rows = [];
for (const s of sets) {
  if (!s.dir) continue;
  const rec = recorded(s.rec);
  for (const screen of SCREENS) {
    const o = s.layout === 'runs' ? path.join(root, s.dir, screen, 'original.png') : path.join(root, s.dir, `${screen}-original.png`);
    const n = s.layout === 'runs' ? path.join(root, s.dir, screen, 'native.png') : path.join(root, s.dir, `${screen}-native.png`);
    if (!fs.existsSync(o) || !fs.existsSync(n)) continue;
    const a = readPng(o);
    const b = readPng(n);
    let ctx = { scale: s.scale, top: s.top, bottom: s.bottom, calibrated: s.scale ? 'given' : '' };
    const want = rec[screen]?.ink;
    if (s.sweep || (want !== undefined && !s.scale)) {
      // the device geometry is not stored next to old captures: find the one that reproduces the recorded ink match
      let best = s.geo?.[a.width] ?? null;
      const scales = a.width === 720 ? [1.75, 2] : a.width === 1080 ? [2.625, 2.75, 3] : [3];
      if (!best) for (const scale of scales)
        for (const top of [0, 24, 28, 28.6, 32, 36, 40])
          for (const bottom of [0, 16, 24, 34]) {
            const r0 = run(a, b, scale, top, bottom, 0);
            const d = want === undefined ? 0 : Math.abs(r0.inkMatch - want);
            if (!best || d < best.d) best = { d, scale, top, bottom };
            if (want !== undefined && d === 0) break;
          }
      (s.geo ??= {})[a.width] = best;
      const r0 = run(a, b, best.scale, best.top, best.bottom, 0);
      ctx = {
        ...best,
        calibrated:
          want === undefined ? 'unverified (no recorded number)' : r0.inkMatch === want ? 'reproduces recorded ink' : `recorded ${want}, got ${r0.inkMatch}`,
      };
    } else if (want !== undefined) {
      const r0 = run(a, b, s.scale, s.top, s.bottom, 0);
      ctx.calibrated = r0.inkMatch === want ? 'reproduces recorded ink' : `recorded ${want}, got ${r0.inkMatch}`;
    }
    const per = {};
    for (const band of bands) {
      const r = run(a, b, ctx.scale, ctx.top, ctx.bottom, band);
      per[band] = { ink: r.inkMatch, diffPx: r.diffPx, cluster: r.largestClusterPx, surface: r.surfaceClusterPx ?? 0, pixelPass: pass(r) };
    }
    rows.push({ set: s.id, screen, recorded: rec[screen]?.status ?? '', ctx, per });
  }
}
const lines = ['| set | screen | recorded | context | ' + bands.map((b) => `band ${b}: ink / cluster / pixel verdict`).join(' | ') + ' |', '|---|---|---|---|' + bands.map(() => '---|').join('')];
for (const r of rows)
  lines.push(`| ${r.set} | ${r.screen} | ${r.recorded} | ${r.ctx.scale}x ${r.ctx.top}/${r.ctx.bottom} (${r.ctx.calibrated}) | ${bands.map((b) => `${r.per[b].ink} / ${r.per[b].cluster} / ${r.per[b].pixelPass ? 'pass' : 'fail'}`).join(' | ')} |`);
console.log(lines.join('\n'));
const flips = rows.filter((r) => bands.slice(1).some((b) => r.per[b].pixelPass !== r.per[0].pixelPass));
console.log(`\nflips (pixel verdict differs from band 0): ${flips.length}`);
for (const f of flips) console.log(` ${f.set} ${f.screen}: ${bands.map((b) => (f.per[b].pixelPass ? 'pass' : 'fail')).join(' -> ')}`);
if (out) fs.writeFileSync(path.resolve(out), `${JSON.stringify({ bands, rows }, null, 2)}\n`);
