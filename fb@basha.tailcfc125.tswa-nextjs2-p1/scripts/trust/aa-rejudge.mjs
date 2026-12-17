// Re-judges every committed full-resolution capture pair with the edge band off and on (docs/trust/aa-tolerance.md).
// Sets, captures and geometry come from docs/trust/capture-sets.json (the same sets `check-captures.mjs` proves reproduce
// their recorded numbers), never from the 393 px board thumbnails.
// Usage: node scripts/trust/aa-rejudge.mjs [--bands 0,1,2] [--out docs/trust/aa-rejudge.json]
// Pixel verdict only: ink / cluster / surface checks of `judge`; the frame result is not recomputed here.
import fs from 'node:fs';
import path from 'node:path';
import { coveredScreens, defaultRoot, loadManifest, pixelPass, recordedResults, rejudge } from './capture-sets.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const bands = opt('--bands', '0,1,2').split(',').map(Number);
const out = opt('--out', '');
const root = defaultRoot;

const rows = [];
for (const set of loadManifest(root).sets) {
  const { byId } = recordedResults(root, set);
  for (const screen of coveredScreens(root, set)) {
    const rec = byId.get(screen);
    const per = {};
    for (const band of bands) {
      const r = rejudge(root, set, screen, { band });
      per[band] = { ink: r.inkMatch, diffPx: r.diffPx, cluster: r.largestClusterPx, surface: r.surfaceClusterPx ?? 0, pixelPass: pixelPass(r) };
    }
    const reproduces = per[0].ink === rec.metrics.inkMatch;
    rows.push({ set: set.id, screen, recorded: rec.status, recordedInk: rec.metrics.inkMatch, reproduces, per });
  }
}
const lines = ['| set | screen | recorded | recorded ink | ' + bands.map((b) => `band ${b}: ink / cluster / pixel verdict`).join(' | ') + ' |', '|---|---|---|---|' + bands.map(() => '---|').join('')];
for (const r of rows)
  lines.push(`| ${r.set} | ${r.screen} | ${r.recorded} | ${r.recordedInk}${r.reproduces ? '' : ' (NOT reproduced)'} | ${bands.map((b) => `${r.per[b].ink} / ${r.per[b].cluster} / ${r.per[b].pixelPass ? 'pass' : 'fail'}`).join(' | ')} |`);
console.log(lines.join('\n'));
const flips = rows.filter((r) => bands.slice(1).some((b) => r.per[b].pixelPass !== r.per[0].pixelPass));
console.log(`\nflips (pixel verdict differs from band 0): ${flips.length}`);
for (const f of flips) console.log(` ${f.set} ${f.screen}: ${bands.map((b) => (f.per[b].pixelPass ? 'pass' : 'fail')).join(' -> ')}`);
if (out) fs.writeFileSync(path.resolve(out), `${JSON.stringify({ bands, rows }, null, 2)}\n`);
