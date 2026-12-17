#!/usr/bin/env node
// Writes the `rwa prove api` config of this proof from the address list: one GET per address of urls.json, compared on status,
// Content-Type, Location and the body (HTML reduced to its facts by page-facts.mjs, XML whole minus <generator>, anything else whole).
// Usage: node api-config.mjs [urls.json] [addresses.api.json]   The output is committed; CI checks that it matches the list.
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const urls = JSON.parse(fs.readFileSync(process.argv[2] ?? path.join(here, 'urls.json'), 'utf8'));
const out = process.argv[3] ?? path.join(here, 'addresses.api.json');
const cfg = {
  title: 'Theme Unit Test: WordPress 7.2 (Twenty Twenty-One) to Next.js, every address',
  outDir: 'out',
  headers: { Accept: '*/*' },
  old: { name: 'wordpress', baseUrl: '${RWA_OLD_URL:-http://127.0.0.1:18110}', reset: 'true', ready: { path: '/', timeoutMs: 180000 } },
  new: { name: 'nextjs', baseUrl: '${RWA_NEW_URL:-http://127.0.0.1:18111}', reset: 'true', ready: { path: '/', timeoutMs: 180000 } },
  corpus: [
    {
      kind: 'requests',
      requests: urls.map((u, i) => ({ id: `a${String(i + 1).padStart(4, '0')}`, method: 'GET', path: u.path })),
    },
  ],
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
