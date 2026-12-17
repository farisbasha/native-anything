#!/usr/bin/env node
// Saves what the running original answers, for porting without WordPress at hand: for every address of urls.json the status,
// the headers and the body (index.json + bodies/<n>), and every theme or core file a page loads (/wp-content/themes/,
// /wp-includes/) under assets/<path>. Reads only, sends GET requests only. No dependency.
// Usage: node mirror.mjs <origin> <urls.json> <out-dir>
import fs from 'node:fs';
import path from 'node:path';

const [origin, urlsFile, outDir] = process.argv.slice(2);
if (!origin || !urlsFile || !outDir) {
  console.error('usage: mirror.mjs <origin> <urls.json> <out-dir>');
  process.exit(2);
}
const O = new URL(origin);
const urls = JSON.parse(fs.readFileSync(urlsFile, 'utf8'));
fs.mkdirSync(path.join(outDir, 'bodies'), { recursive: true });
const index = [];
const assets = new Set();
const ASSET = /^\/(wp-content\/themes|wp-includes)\//;

for (const [i, u] of urls.entries()) {
  const r = await fetch(O.origin + u.path, { redirect: 'manual' });
  const buf = Buffer.from(await r.arrayBuffer());
  const headers = {};
  r.headers.forEach((v, k) => {
    headers[k] = v;
  });
  // media bodies are in the export's uploads already: keep their hash and size only
  const media = /^(image|audio|video)\//.test(headers['content-type'] ?? '');
  const file = media ? undefined : `bodies/${String(i).padStart(4, '0')}`;
  if (file) fs.writeFileSync(path.join(outDir, file), buf);
  const sha256 = (await import('node:crypto')).createHash('sha256').update(buf).digest('hex');
  index.push({ path: u.path, status: r.status, headers, body: file, sha256, size: buf.length });
  if (/html/.test(headers['content-type'] ?? '')) {
    for (const m of buf.toString('utf8').matchAll(/\b(?:href|src)=(["'])(.*?)\1/g)) {
      try {
        const a = new URL(m[2].replace(/&#0*38;|&amp;/g, '&'), O);
        if (a.origin === O.origin && ASSET.test(a.pathname)) assets.add(a.pathname);
      } catch {}
    }
  }
}
// files that the stylesheets load (fonts, images)
const queue = [...assets];
const seen = new Set();
while (queue.length) {
  const p = queue.shift();
  if (seen.has(p)) continue;
  seen.add(p);
  const r = await fetch(O.origin + p);
  if (r.status !== 200) continue;
  const buf = Buffer.from(await r.arrayBuffer());
  const dest = path.join(outDir, 'assets', p);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  if (p.endsWith('.css'))
    for (const m of buf.toString('utf8').matchAll(/url\((['"]?)([^'")]+)\1\)/g)) {
      if (m[2].startsWith('data:')) continue;
      try {
        const a = new URL(m[2], O.origin + p);
        if (a.origin === O.origin && ASSET.test(a.pathname)) queue.push(a.pathname);
      } catch {}
    }
}
fs.writeFileSync(path.join(outDir, 'index.json'), `${JSON.stringify(index, null, 1)}\n`);
console.log(`mirrored ${index.length} addresses and ${seen.size} theme or core files to ${outDir}`);
