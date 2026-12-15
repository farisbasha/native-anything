#!/usr/bin/env node
// Regenerates (or with --check, verifies) the committed parity badges in docs/badges from the committed reports.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const cli = path.join(root, 'dist/src/cli.js');
const BADGES = [
  ['examples/streakly-swiftui/parity/parity-report.v0.json', 'parity-ios', 'parity iOS'],
  ['examples/streakly-compose/parity/parity-report.v0.json', 'parity-android', 'parity android'],
  ['examples/api-realworld/results/gin-vs-express/parity-report.v0.json', 'api-gin-vs-express', 'api parity'],
  ['examples/api-realworld/results/gin-vs-flask/parity-report.v0.json', 'api-gin-vs-flask', 'api parity'],
  ['examples/api-express-to-fastify/results/parity-report.v0.json', 'api-express-to-fastify', 'api parity'],
];
const check = process.argv.includes('--check');
const out = check ? fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-badges-')) : path.join(root, 'docs/badges');
let stale = 0;
for (const [report, name, label] of BADGES) {
  const r = spawnSync('node', [cli, 'badge', path.join(root, report), '--out', out, '--name', name, '--label', label, '-q'], {
    encoding: 'utf8',
  });
  if (r.status !== 0) {
    console.error(r.stderr);
    process.exit(1);
  }
  if (check)
    for (const ext of ['svg', 'json']) {
      const a = fs.readFileSync(path.join(out, `${name}.${ext}`), 'utf8');
      const f = path.join(root, 'docs/badges', `${name}.${ext}`);
      if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== a) {
        console.error(`stale badge: docs/badges/${name}.${ext} (run: node scripts/badges.mjs)`);
        stale++;
      }
    }
}
if (check) fs.rmSync(out, { recursive: true, force: true });
if (stale) process.exit(1);
console.log(check ? 'badges are up to date' : `wrote ${BADGES.length} badges to docs/badges`);
