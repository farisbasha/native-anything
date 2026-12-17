#!/usr/bin/env node
// Re-judges every committed app capture set (docs/trust/capture-sets.json) with a build of the judge and writes, per
// screen, the status and the reason lines of `judge` (scoring.ts). Pixel checks always; element frames where the set keeps
// both hierarchies next to its captures (`original-hierarchy.json`, `native-hierarchy.json`, iOS maestro format).
// Elements of the original also feed the colour check. Run it with the build before and after a judge change and compare the two files (docs/policies/judge-changes.md).
// Usage: node scripts/trust/rejudge-app.mjs [--dist dist] [--out file.json]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { capturePath, coveredScreens, defaultRoot, loadManifest, recordedResults } from './capture-sets.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const dist = path.resolve(opt('--dist', path.join(defaultRoot, 'dist')));
const imp = (rel) => import(pathToFileURL(path.join(dist, rel)).href);
const { judge, DEFAULT_THRESHOLDS: T } = await imp('src/core/scoring.js');
const { comparePngs } = await imp('src/modes/app/comparators/pixel.js');
const { compareFrames, extractElements } = await imp('src/modes/app/comparators/frames.js');
const { readPng } = await imp('src/core/util/png.js');
const where = await imp('src/modes/app/comparators/where.js').catch(() => null);
const colour = await imp('src/modes/app/comparators/colour.js').catch(() => null);

const root = defaultRoot;
const rows = [];
for (const set of loadManifest(root).sets) {
  const { report } = recordedResults(root, set);
  const g = set.geometry;
  const flats = set.flats ?? report.comparator?.flats;
  for (const screen of coveredScreens(root, set)) {
    const ap = capturePath(root, set, screen, 'original');
    const a = readPng(ap);
    const b = readPng(capturePath(root, set, screen, 'native'));
    const opts = { scale: g.scale, topMaskPt: g.topPt, bottomMaskPt: g.bottomPt, flats };
    const { result: pixel, diff } = comparePngs(a, b, opts);
    const dir = path.dirname(ap);
    const hier = (side) => {
      const f = path.join(dir, `${side}-hierarchy.json`);
      if (!fs.existsSync(f)) return null;
      return extractElements(JSON.parse(fs.readFileSync(f, 'utf8')), {
        topPt: g.topPt,
        bottomPt: a.height / g.scale - g.bottomPt,
      });
    };
    const oe = hier('original');
    const ne = hier('native');
    const frames = oe && ne ? compareFrames(oe, ne, T.framePt) : null;
    const w = where ? where.diffWhere({ a, b, diff, pixel, opts, original: oe, port: ne }, T) : undefined;
    const colours = colour && oe ? colour.colourChanges(a, b, oe, opts, T.textColourDelta, T.framePt) : undefined;
    const v = judge(pixel, frames, T, w, colours);
    rows.push({ set: set.id, screen, frames: frames !== null, status: v.status, reasons: v.reasons });
  }
}
const out = opt('--out', null);
const text = `${JSON.stringify({ schema: 'rewrite-anything/rejudge-app@0', rows }, null, 1)}\n`;
if (out) fs.writeFileSync(out, text);
for (const r of rows) console.log(`${r.set}\t${r.screen}\t${r.frames ? 'frames' : 'pixels'}\t${r.status}\t${r.reasons.join(' | ')}`);
