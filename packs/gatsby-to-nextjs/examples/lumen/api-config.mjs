#!/usr/bin/env node
// Writes the `rwa prove api` config of this proof from the address list: one GET per address of urls.json (crawl.mjs), compared
// on status, Content-Type and the body (HTML reduced to its facts by page-facts.mjs, the feed and the sitemaps whole minus the
// three build-to-build differences page-facts.mjs names, images by hash).
// Usage: node api-config.mjs [urls.json] [lumen.api.json]   The output is committed.
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const urls = JSON.parse(fs.readFileSync(process.argv[2] ?? path.join(here, 'urls.json'), 'utf8'));
const out = process.argv[3] ?? path.join(here, 'lumen.api.json');
const side = (name, port) => ({ name, baseUrl: `\${RWA_${name === 'gatsby' ? 'OLD' : 'NEW'}_URL:-http://127.0.0.1:${port}}`, reset: 'true', ready: { path: '/', timeoutMs: 120000 } });
const cfg = {
  title: 'Lumen blog: Gatsby 5 to Next.js 16, every address',
  outDir: 'out',
  headers: { Accept: '*/*' },
  old: side('gatsby', 18121),
  new: side('nextjs', 18122),
  corpus: [{ kind: 'requests', requests: urls.map((u, i) => ({ id: `a${String(i + 1).padStart(3, '0')}`, method: 'GET', path: u.path })) }],
  probes: { enabled: false },
  matrix: { enabled: false },
  normalise: {
    headers: ['content-type', 'location'],
    body: { ids: false, timestamps: false, tokens: false, uuids: false, captured: false },
    commands: [{ id: 'page-facts', command: 'node ./page-facts.mjs' }],
  },
  noiseRuns: 1,
  timeoutMs: 30000,
};
fs.writeFileSync(out, `${JSON.stringify(cfg, null, 2)}\n`);
console.log(`${out}: ${urls.length} requests`);
