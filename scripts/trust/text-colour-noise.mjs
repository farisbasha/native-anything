#!/usr/bin/env node
// Noise floor of the colour check (src/modes/app/comparators/colour.ts): the largest ink-colour difference of any labelled
// leaf element between two captures, for every pair given. Clean pairs and A/A pairs set the floor; planted defects show
// what the check catches. Prints one Markdown row per pair (docs/trust/text-colour.md).
//
//   node scripts/trust/text-colour-noise.mjs                       committed app captures with both hierarchies
//        [--artifact <dir> --scale s --top pt --bottom pt]...      a downloaded android-proof / ios-proof artifact: the clean
//                                                                  iteration 0001 of each screen and every planted defect
//        [--aa <artifact A> <artifact B> --scale s --top pt --bottom pt]  the original of each screen in two runs (A/A)
//        [--noise <artifact> --scale s --top pt --bottom pt]       A/A inside one run: every pair of the noise-floor captures of the
//                                                                  original (`rwa prove --noise-floor`, noise/<mode>/<screen>/NN)
import fs from 'node:fs';
import path from 'node:path';
import { elementColours } from '../../dist/src/modes/app/comparators/colour.js';
import { extractElements } from '../../dist/src/modes/app/comparators/frames.js';
import { readPng } from '../../dist/src/core/util/png.js';

const root = path.resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const rows = [];

/** The original's elements: its element list, its hierarchy, or (older artifacts) the `rn=[...]` boxes of a frames.txt. */
function elementsOf(dir, png, geo, framesTxt) {
  const list = path.join(dir, 'original-elements.json');
  if (fs.existsSync(list)) return read(list);
  const hier = path.join(dir, 'original-hierarchy.json');
  if (fs.existsSync(hier))
    return extractElements(read(hier), { topPt: geo.top, bottomPt: png.height / geo.scale - geo.bottom });
  if (!framesTxt || !fs.existsSync(framesTxt)) return null;
  const els = [];
  for (const line of fs.readFileSync(framesTxt, 'utf8').split('\n')) {
    const m = /^ {2}(?:ok|box|OFF|MISS) +(?:d=\S+)? +(.*?) +rn=\[([-\d.]+),([-\d.]+),([-\d.]+),([-\d.]+)\]/.exec(line);
    if (m) els.push({ label: m[1].trim(), x: +m[2], y: +m[3], w: +m[4], h: +m[5] });
  }
  return els.length ? els : null;
}

function measure(kind, name, aFile, bFile, els, geo, flats, verdict = '') {
  if (!els) return;
  const c = elementColours(readPng(aFile), readPng(bFile), els, {
    scale: geo.scale,
    topMaskPt: geo.top,
    bottomMaskPt: geo.bottom,
    flats: flats ?? 'auto',
  });
  const w = c[0];
  rows.push({ kind, name, leaves: c.length, max: w?.delta ?? 0, worst: w ? `"${w.label.slice(0, 24)}" ${w.original} / ${w.port}` : '-', verdict });
}

// committed captures with both hierarchies (iOS trust fixtures)
for (const app of fs.readdirSync(path.join(root, 'examples'))) {
  const rec = path.join(root, 'examples', app, 'trust/recorded');
  if (!fs.existsSync(rec)) continue;
  const fx = path.join(root, 'examples', app, 'trust/fixture.json');
  const meta = fs.existsSync(fx) ? read(fx) : {};
  const geo = { scale: meta.scale ?? 3, top: meta.statusBarPt ?? 62, bottom: meta.homeIndicatorPt ?? 34 };
  for (const s of fs.readdirSync(rec)) {
    const d = path.join(rec, s);
    if (!fs.existsSync(path.join(d, 'original-hierarchy.json'))) continue;
    const a = path.join(d, 'original.png');
    measure('clean', `${app} ${s} (committed)`, a, path.join(d, 'native.png'), elementsOf(d, readPng(a), geo), geo, meta.flats);
  }
}

/** Geometry flags of the `--artifact` / `--aa` group starting at `i` (up to the next group). */
const geoAt = (i) => {
  const end = args.findIndex((a, j) => j > i && (a === '--artifact' || a === '--aa' || a === '--noise'));
  const group = args.slice(i, end < 0 ? args.length : end);
  const o = (k, d) => (group.includes(k) ? Number(group[group.indexOf(k) + 1]) : d);
  return { scale: o('--scale', 2.625), top: o('--top', 48), bottom: o('--bottom', 0) };
};
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--artifact') {
    const art = path.resolve(args[i + 1]);
    const geo = geoAt(i);
    const tag = ['android-proof', 'ios-proof-board'].includes(path.basename(art)) ? path.basename(path.dirname(art)) : path.basename(art);
    for (const s of fs.readdirSync(path.join(art, 'runs'))) {
      const d = path.join(art, 'runs', s, '0001');
      const rec = read(path.join(d, 'result.json'));
      const a = path.join(d, 'original.png');
      measure('clean', `${tag} ${s}`, a, path.join(d, 'native.png'), elementsOf(path.join(art, 'ref', s), readPng(a), geo, path.join(d, 'frames.txt')), geo, rec.pixel.flats, rec.status);
    }
    const dd = path.join(art, 'defects');
    for (const id of fs.existsSync(dd) ? fs.readdirSync(dd).sort() : []) {
      const d = path.join(dd, id);
      if (!fs.existsSync(path.join(d, 'result.json'))) continue;
      const rec = read(path.join(d, 'result.json'));
      const a = path.join(d, 'original.png');
      measure('planted', `${tag} ${id}`, a, path.join(d, 'native.png'), elementsOf(path.join(art, 'ref', rec.screen), readPng(a), geo), geo, rec.pixel.flats, rec.status);
    }
  }
  if (args[i] === '--noise') {
    const art = path.resolve(args[i + 1]);
    const geo = geoAt(i);
    const tag = path.basename(art);
    const base = path.join(art, 'noise');
    for (const mode of fs.existsSync(base) ? fs.readdirSync(base) : []) {
      const md = path.join(base, mode);
      if (!fs.statSync(md).isDirectory()) continue;
      for (const s of fs.readdirSync(md)) {
        const sd = path.join(md, s);
        if (!fs.statSync(sd).isDirectory()) continue;
        const caps = fs.readdirSync(sd).filter((n) => fs.existsSync(path.join(sd, n, 'original.png'))).sort();
        for (let x = 0; x < caps.length; x++)
          for (let y = x + 1; y < caps.length; y++) {
            const a = path.join(sd, caps[x], 'original.png');
            const els = elementsOf(path.join(sd, caps[x]), readPng(a), geo);
            measure('A/A', `${tag} ${mode} ${s} ${caps[x]}/${caps[y]}`, a, path.join(sd, caps[y], 'original.png'), els, geo, 'auto');
          }
      }
    }
  }
  if (args[i] === '--aa') {
    const [x, y] = [path.resolve(args[i + 1]), path.resolve(args[i + 2])];
    const geo = geoAt(i);
    for (const s of fs.readdirSync(path.join(x, 'ref'))) {
      const a = path.join(x, 'ref', s, 'original.png');
      const b = path.join(y, 'ref', s, 'original.png');
      if (!fs.existsSync(b)) continue;
      measure('A/A', `original ${s}`, a, b, elementsOf(path.join(x, 'ref', s), readPng(a), geo), geo, 'auto');
    }
  }
}

console.log('| Pair | Kind | Leaf elements | Largest difference | Element, original / port | Recorded verdict |');
console.log('|---|---|---:|---:|---|---|');
for (const r of rows) console.log(`| ${r.name} | ${r.kind} | ${r.leaves} | ${r.max} | ${r.worst} | ${r.verdict} |`);
