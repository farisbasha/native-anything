// One poster for one pack: `node brand/poster.mjs <pack-id|pack-dir> [--out file.png] [--size 1280x640]`
// This is what `rwa poster` runs. A pack in posters/facts.json gets its poster from the ledger numbers there (a verdict
// only when the ledger counts it as verified); any other pack gets the experimental card with its two technologies.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, closeBrowser, htmlToPng } from './src/lib.mjs';
import { TECH, loadFacts } from './src/facts.mjs';
import { packPoster } from './src/posters.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const target = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!target) {
  console.error('usage: rwa poster <pack-id|pack-dir> [--out file.png] [--size 1280x640]');
  process.exit(1);
}
const cwd = process.env.RWA_CWD ?? process.cwd();
const dir = fs.existsSync(path.resolve(cwd, target, 'pack.yaml')) ? path.resolve(cwd, target) : path.join(ROOT, 'packs', target);
if (!fs.existsSync(path.join(dir, 'pack.yaml'))) {
  console.error(`no pack "${target}" (looked for ${dir}/pack.yaml)`);
  process.exit(1);
}
const [w, h] = (opt('--size', '1280x640').match(/^(\d{3,4})x(\d{3,4})$/) ?? []).slice(1).map(Number);
if (!w) {
  console.error('--size must look like 1280x640');
  process.exit(1);
}
const id = path.basename(dir);
const out = path.resolve(cwd, opt('--out', `${id}-poster.png`));
if (!out.endsWith('.png')) {
  console.error('posters are PNG files: use --out <file>.png');
  process.exit(1);
}
const facts = loadFacts();
let override;
if (!facts.packs[id]) {
  const y = fs.readFileSync(path.join(dir, 'pack.yaml'), 'utf8');
  const fw = (side) => (y.match(new RegExp(`^${side}:\\n\\s+framework: (.+)$`, 'm')) ?? [])[1]?.trim();
  const [from, to] = [fw('from'), fw('to')];
  override = { from: from ?? 'Before', to: to ?? 'After', fromTech: TECH[from] ?? null, toTech: TECH[to] ?? null, unit: 'checks', verdict: null, applications: [] };
}
const c = packPoster(id, facts, { w, h }, override);
const r = await htmlToPng(c.html, out, w, h, { scale: 2 });
await closeBrowser();
for (const p of r.problems) console.warn(`layout: ${p}`);
console.log(path.relative(cwd, out));
