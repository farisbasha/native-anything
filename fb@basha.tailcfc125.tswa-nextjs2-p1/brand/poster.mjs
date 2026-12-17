// One poster for one pack: `node brand/poster.mjs <pack-id|pack-dir> [--theme dark|light] [--out file.svg|file.png] [--size WxH]`
// This is what `rwa poster` runs. A pack with a committed proof gets its real poster (numbers and screenshots from the
// reports through src/data.mjs); any other pack gets the type-only card: its two framework names and its status.
import fs from 'node:fs';
import path from 'node:path';
import { closeBrowser, svgToPng, ROOT } from './src/lib.mjs';
import { loadData } from './src/data.mjs';
import { PACK_POSTERS, compose, genericPackSpec } from './src/posters.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const target = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const theme = opt('--theme', 'light');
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
const d = loadData();
let c;
if (PACK_POSTERS[id]) c = compose(PACK_POSTERS[id], theme, d, { w, h });
else {
  const poster = fs.existsSync(path.join(dir, 'poster.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'poster.json'), 'utf8')) : {};
  const y = fs.readFileSync(path.join(dir, 'pack.yaml'), 'utf8');
  const g = (re) => (y.match(re) ?? [])[1]?.trim();
  const from = poster.from?.label ?? g(/^from:\n\s+framework: (.+)$/m) ?? 'Before';
  const to = poster.to?.label ?? g(/^to:\n\s+framework: (.+)$/m) ?? 'After';
  const status = process.env.RWA_POSTER_STATUS ?? g(/^status: (\w+)/m) ?? 'experimental';
  c = compose('pack-card', theme, d, { w, h, spec: genericPackSpec({ from, to, status }) });
}
const out = path.resolve(cwd, opt('--out', `${id}-poster-${theme}.svg`));
fs.mkdirSync(path.dirname(out), { recursive: true });
if (out.endsWith('.png')) await svgToPng(c.svg, out, w, h, { scale: 2 });
else fs.writeFileSync(out, c.svg);
await closeBrowser();
console.log(path.relative(cwd, out));
