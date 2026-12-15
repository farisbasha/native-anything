// Regenerates every poster (SVG) from the committed reports: node scripts/posters/build.mjs [--check]
// Needs `npm run build` first. PNGs are rendered from these SVGs by scripts/posters/render.mjs.
import fs from 'node:fs';
import path from 'node:path';

import { buildAll } from '../../dist/src/core/poster/index.js';

const root = path.resolve(import.meta.dirname, '../..');
const check = process.argv.includes('--check');
const files = buildAll(root);
let stale = 0;
for (const f of files) {
  const abs = path.join(root, f.file);
  const cur = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : undefined;
  if (cur === f.svg) continue;
  if (check) {
    stale++;
    console.error(`stale: ${f.file}`);
  } else {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, f.svg);
    console.log(`wrote ${f.file}`);
  }
}
if (check && stale) {
  console.error(`${stale} poster(s) are out of date: run node scripts/posters/build.mjs`);
  process.exit(1);
}
const list = `${JSON.stringify(
  files.filter((f) => f.png).map((f) => ({ svg: f.file, png: f.file.replace(/\.svg$/, '.png'), ...f.png })),
  null,
  2,
)}\n`;
const listPath = path.join(root, 'scripts/posters/png.json');
if (check) {
  if (!fs.existsSync(listPath) || fs.readFileSync(listPath, 'utf8') !== list) {
    console.error('stale: scripts/posters/png.json');
    process.exit(1);
  }
} else fs.writeFileSync(listPath, list);
console.log(check ? `${files.length} posters up to date` : `${files.length} posters generated`);
