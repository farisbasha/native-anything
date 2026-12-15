// Fails when an internal link or asset in the built site does not exist.
import fs from 'node:fs';
import path from 'node:path';

const dist = path.resolve(import.meta.dirname, '../dist');
const BASE = process.env.SITE_BASE ?? '/rewrite-anything';
const files = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (p.endsWith('.html') && !p.includes(`${path.sep}boards${path.sep}`)) files.push(p);
  }
};
walk(dist);
let bad = 0;
const exists = (url) => {
  const rel = url.slice(BASE.length).split('#')[0].split('?')[0];
  const p = path.join(dist, rel);
  return fs.existsSync(p) && (fs.statSync(p).isFile() || fs.existsSync(path.join(p, 'index.html')));
};
for (const f of files) {
  const html = fs.readFileSync(f, 'utf8');
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#]*)(#[^"]*)?"/g)) {
    const url = m[1];
    if (url.startsWith('//')) continue;
    if (!url.startsWith(BASE)) {
      console.error(`${path.relative(dist, f)}: link outside the base path: ${url}`);
      bad++;
    } else if (!exists(url)) {
      console.error(`${path.relative(dist, f)}: missing ${url}`);
      bad++;
    }
  }
}
console.log(`${files.length} pages checked, ${bad} problem(s)`);
process.exit(bad ? 1 : 0);
