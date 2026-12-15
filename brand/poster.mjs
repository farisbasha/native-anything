// One poster for one pack: `node brand/poster.mjs <pack-id|pack-dir> [--theme dark|light] [--out file.svg|file.png] [--size WxH]`
// This is what `rwa poster` runs. Numbers come from the committed reports through src/data.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { closeBrowser, svgToPng, ROOT } from './src/lib.mjs';
import { loadData } from './src/data.mjs';
import { genericPackCard, packCard } from './src/posters.mjs';
import { doc, fit } from './src/scene.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const target = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const theme = opt('--theme', 'dark');
if (!target || !['dark', 'light'].includes(theme)) {
  console.error('usage: rwa poster <pack-id|pack-dir> [--theme dark|light] [--out file.svg|file.png] [--size 1280x640]');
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
const poster = JSON.parse(fs.readFileSync(path.join(dir, 'poster.json'), 'utf8'));
const d = loadData();
let inner;
if (d.packs.some((p) => p.id === id)) inner = packCard(theme, d, id);
else {
  const y = fs.readFileSync(path.join(dir, 'pack.yaml'), 'utf8');
  inner = genericPackCard(theme, { title: poster.title, subtitle: poster.subtitle, from: { tech: poster.from?.tech ?? poster.from?.label, label: poster.from?.label }, to: { tech: poster.to?.tech ?? poster.to?.label, label: poster.to?.label }, status: process.env.RWA_POSTER_STATUS ?? (y.match(/^status: (\w+)/m) ?? [])[1] ?? 'experimental' });
}
const out = path.resolve(cwd, opt('--out', `${id}-poster-${theme}.svg`));
fs.mkdirSync(path.dirname(out), { recursive: true });
const svg = doc(w, h, fit(theme, inner, w, h, { uid: 'p' }));
if (out.endsWith('.png')) await svgToPng(svg, out, w, h, { scale: 2 });
else fs.writeFileSync(out, svg);
await closeBrowser();
console.log(path.relative(cwd, out));
