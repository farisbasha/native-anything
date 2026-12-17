// Runs Lighthouse (performance, accessibility, SEO, best practices) on the built site and prints one line per page.
// Usage (after `npm run build` in site/ and with Chrome installed): node scripts/lighthouse.mjs [--min 95]
// With --min the script exits 1 when a score is below it. Pages come from the built output: the home page, the
// migration matrix, a verified pack page, the evidence page and the get-started hub.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const site = path.resolve(import.meta.dirname, '..');
const BASE = '/rewrite-anything';
const minArg = process.argv.indexOf('--min');
const min = minArg > 0 ? Number(process.argv[minArg + 1]) : 0;
const serve = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-lh-'));
fs.symlinkSync(path.join(site, 'dist'), path.join(serve, BASE.slice(1)));
const port = 8791;
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: serve, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1500));
const pages = ['', 'migrations/', 'migrations/vue-to-react/', 'evidence/', 'getting-started/'];
let worst = 100;
try {
  for (const p of pages) {
    const url = `http://127.0.0.1:${port}${BASE}/${p}`;
    const out = execFileSync('npx', ['--yes', 'lighthouse@13.8.0', url, '--only-categories=performance,accessibility,seo,best-practices', '--chrome-flags=--headless=new --no-sandbox', '--output=json', '--quiet'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const c = JSON.parse(out).categories;
    const s = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.round(v.score * 100)]));
    worst = Math.min(worst, ...Object.values(s));
    console.log(`${(`/${p}`).padEnd(28)} performance ${s.performance}  accessibility ${s.accessibility}  seo ${s.seo}  best-practices ${s['best-practices']}`);
  }
} finally {
  server.kill();
}
if (min && worst < min) {
  console.error(`lowest score ${worst} is below ${min}`);
  process.exit(1);
}
