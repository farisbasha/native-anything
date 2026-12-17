#!/usr/bin/env node
// Regenerates (or with --check, verifies) the committed match badges in docs/badges from the committed reports,
// and the README's "verified packs" badge from the proof ledger snapshot (brand/posters/facts.json, which check-proofs.mjs compares with
// the ledger).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const cli = path.join(root, 'dist/src/cli.js');
const BADGES = [
  ['examples/streakly-swiftui/proof/proof-report.v0.json', 'match-ios', 'iOS'],
  ['examples/streakly-compose/proof/proof-report.v0.json', 'match-android', 'Android'],
  ['examples/api-realworld/results/gin-vs-express/proof-report.v0.json', 'api-gin-vs-express', 'API check'],
  ['examples/api-realworld/results/gin-vs-flask/proof-report.v0.json', 'api-gin-vs-flask', 'API check'],
  ['examples/api-express-to-fastify/results/proof-report.v0.json', 'api-express-to-fastify', 'API check'],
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
{
  const { renderBadgeSvg } = await import(path.join(root, 'dist/src/core/ci/badge.js'));
  const { packs } = JSON.parse(fs.readFileSync(path.join(root, 'brand/posters/facts.json'), 'utf8'));
  const n = Object.values(packs).filter((p) => p.verdict).length;
  const svg = renderBadgeSvg({ label: 'verified packs', message: String(n), color: '#1D44D8' });
  const f = path.join(root, 'docs/badges/verified-packs.svg');
  if (!check) fs.writeFileSync(f, svg);
  else if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== svg) {
    console.error('stale badge: docs/badges/verified-packs.svg (run: node scripts/badges.mjs)');
    stale++;
  }
}
if (check) fs.rmSync(out, { recursive: true, force: true });
if (stale) process.exit(1);
console.log(check ? 'badges are up to date' : `wrote ${BADGES.length + 1} badges to docs/badges`);
