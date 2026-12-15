// Renders the PNG posters listed in scripts/posters/png.json with headless Chrome.
//   CHROME=/path/to/chrome FONTS=/dir/with/woff2 node scripts/posters/render.mjs [--img] [--only name] [--out dir]
// The SVG is inlined into a page that loads Inter (stand-in for the system sans) and JetBrains Mono, so a
// machine without those fonts still renders the real look. --img shows the SVG through <img> instead,
// the way GitHub shows it (system fonts only), for a fidelity check.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const chrome = process.env.CHROME ?? 'google-chrome';
const fontDir = process.env.FONTS;
let list = JSON.parse(fs.readFileSync(path.join(root, 'scripts/posters/png.json'), 'utf8'));
if (flag('--all-svgs')) {
  // every poster SVG at its own size (for review): .github/assets/**.svg and launch/*.svg
  list = [];
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.svg$/.test(f.name) && /hero|poster|social|launch|og/.test(p)) {
        const m = /viewBox="0 0 (\d+) (\d+)"/.exec(fs.readFileSync(p, 'utf8'));
        if (m) list.push({ svg: path.relative(root, p), png: path.relative(root, p).replace(/[\\/]/g, '_').replace(/\.svg$/, '.png'), w: +m[1], h: +m[2] });
      }
    }
  };
  walk(path.join(root, '.github/assets'));
  walk(path.join(root, 'launch'));
}
const only = opt('--only');
const outDir = opt('--out');

function fontFace(family, weight, file) {
  if (!fontDir) return '';
  const p = path.join(fontDir, file);
  if (!fs.existsSync(p)) return '';
  return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(p).toString('base64')}) format('woff2')}`;
}

const css = [
  fontFace('Inter', '100 900', 'inter-latin-wght-normal.woff2'),
  fontFace('JetBrains Mono', 500, 'jetbrains-mono-latin-500-normal.woff2'),
  fontFace('JetBrains Mono', 600, 'jetbrains-mono-latin-600-normal.woff2'),
  fontFace('JetBrains Mono', 700, 'jetbrains-mono-latin-700-normal.woff2'),
  "svg .sans{font-family:Inter,-apple-system,'Segoe UI',Arial,sans-serif !important}",
  "svg .mono{font-family:'JetBrains Mono',ui-monospace,Menlo,monospace !important}",
  '*{margin:0;padding:0}html,body{background:#000}',
].join('');

let n = 0;
for (const e of list) {
  if (only && !e.svg.includes(only)) continue;
  const svgPath = path.join(root, e.svg);
  const svg = fs.readFileSync(svgPath, 'utf8');
  const html = flag('--img')
    ? `<!doctype html><meta charset=utf-8><style>*{margin:0}</style><img src="file://${svgPath}" width="${e.w}" height="${e.h}">`
    : `<!doctype html><meta charset=utf-8><style>${css}</style>${svg}`;
  const tmp = path.join(os.tmpdir(), `rwa-poster-${process.pid}-${n}.html`);
  fs.writeFileSync(tmp, html);
  const out = outDir ? path.join(outDir, path.basename(e.png)) : path.join(root, e.png);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--virtual-time-budget=2000',
      `--window-size=${e.w},${e.h}`,
      `--screenshot=${out}`,
      `file://${tmp}`,
    ],
    { stdio: 'ignore' },
  );
  fs.rmSync(tmp);
  console.log(`rendered ${path.relative(root, out)} ${e.w}x${e.h}`);
  n++;
}
