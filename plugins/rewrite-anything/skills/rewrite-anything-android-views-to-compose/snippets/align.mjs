#!/usr/bin/env node
// Where must a block of the port move to sit on the original? For each region (dp, measured on the ORIGINAL capture) it searches the
// offset of the port's capture with the least pixel difference. Use it on a run folder of `rwa prove` (original.png, native.png).
//   node align.mjs <run-dir> [--scale px-per-dp] [--radius px] name=x,y,w,h ...
// Output per region: dx, dy (px and dp; positive = move the port's block right / down) and the mean channel error before and after.
// An offset at the radius means the search hit its edge: widen --radius. Needs pngjs (a dependency of rewrite-anything).
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? Number(args[args.indexOf(n) + 1]) : d);
const dir = args[0];
const s = opt('--scale', 2.625);
const R = opt('--radius', 30);
const read = (f) => PNG.sync.read(fs.readFileSync(`${dir}/${f}`));
const a = read('original.png');
const b = read('native.png');
for (const r of args.slice(1).filter((x) => x.includes('='))) {
  const [name, rect] = r.split('=');
  const [x, y, w, h] = rect.split(',').map((v) => Math.round(Number(v) * s));
  const cost = (dx, dy) => {
    let t = 0;
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) {
        const sx = i - dx;
        const sy = j - dy;
        if (sx < 0 || sy < 0 || sx >= b.width || sy >= b.height) {
          t += 765;
          continue;
        }
        const ia = (j * a.width + i) * 4;
        const ib = (sy * b.width + sx) * 4;
        for (let c = 0; c < 3; c++) t += Math.abs(a.data[ia + c] - b.data[ib + c]);
      }
    return t / (w * h * 3);
  };
  const c0 = cost(0, 0);
  let best = [0, 0, c0];
  for (let dy = -R; dy <= R; dy++)
    for (let dx = -R; dx <= R; dx++) {
      const c = cost(dx, dy);
      if (c < best[2]) best = [dx, dy, c];
    }
  const edge = Math.abs(best[0]) === R || Math.abs(best[1]) === R ? '  (at the radius: widen it)' : '';
  console.log(
    `${name.padEnd(14)} dx ${best[0]} px (${(best[0] / s).toFixed(2)} dp)  dy ${best[1]} px (${(best[1] / s).toFixed(2)} dp)  error ${c0.toFixed(2)} -> ${best[2].toFixed(2)}${edge}`,
  );
}
