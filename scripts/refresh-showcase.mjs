#!/usr/bin/env node
// Refreshes the committed showcase report of every pack whose report the proof ledger contradicts (the check in
// scripts/showcase.mjs that check-proofs runs), from the ledger entry the check names: the newest deciding entry of the
// pack's first application on the surface the report shows. The ledger keeps each entry's report.json byte for byte as the
// run's artifact had it (its sha256 is in meta.json), so the new committed report always equals a ledger entry. The files next
// to the report that came from the same artifact (findings.json, report.html, the pack's proof.board) are taken from the run's
// artifact, matched by the report's sha256; when they cannot be found the pack is left as it is and listed, never half done.
// A pack whose proof/README.md names "Showcase run: <id>" is never touched: a maintainer chose that run.
// Usage: node scripts/refresh-showcase.mjs [--write] [--no-download] [pack-id ...]   (default: every pack; dry run)
// Run by ledger-facts.yml after `rwa ledger pull`; `rwa agents sync` then refreshes the plugin copies.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';
import { showcaseMismatch } from './showcase.mjs';

const REPO = 'farisbasha/rewrite-anything';
/** Files next to a showcase report that the same artifact holds. */
export const SIBLINGS = ['findings.json', 'report.html'];
const sha256 = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex');

/** Every file under a folder. */
function files(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...files(p));
    else if (e.isFile()) out.push(p);
  }
  return out;
}

/**
 * Downloads the artifacts of a run into `dest` (every artifact under 200 MB: reports and captures, not built applications).
 * Returns false when nothing could be downloaded.
 */
export function ghDownload(runId, dest) {
  const list = spawnSync('gh', ['api', `repos/${REPO}/actions/runs/${runId}/artifacts?per_page=100`, '--jq',
    '.artifacts[] | select(.expired == false and .size_in_bytes < 200000000) | .name'], { encoding: 'utf8' });
  if (list.status !== 0) return false;
  let any = false;
  for (const name of list.stdout.split('\n').filter(Boolean)) {
    const r = spawnSync('gh', ['run', 'download', runId, '-R', REPO, '-n', name, '-D', path.join(dest, name)], { encoding: 'utf8' });
    any ||= r.status === 0;
  }
  return any;
}

/**
 * What to refresh: one item per pack whose committed showcase report the ledger contradicts and that names no showcase run.
 * `lib` is the ledger module (dist/src/core/ledger/ledger.js), `ledger` a loaded ledger.
 */
export function planRefresh(root, ledger, lib, only = []) {
  const plan = [];
  for (const id of fs.readdirSync(path.join(root, 'packs')).sort()) {
    const dir = path.join(root, 'packs', id);
    if (!fs.existsSync(path.join(dir, 'pack.yaml')) || (only.length && !only.includes(id))) continue;
    const proof = YAML.parse(fs.readFileSync(path.join(dir, 'pack.yaml'), 'utf8'))?.proof ?? {};
    if (!proof.report) continue;
    const reportPath = path.resolve(dir, proof.report);
    if (!fs.existsSync(reportPath)) continue;
    const readme = path.join(dir, 'proof', 'README.md');
    if (fs.existsSync(readme) && /^Showcase run:/m.test(fs.readFileSync(readme, 'utf8'))) continue;
    const all = lib.decidingEntries(ledger, id);
    const first = all.filter((e) => lib.entryApp(e) === lib.PRIMARY_APP);
    const entries = first.length ? first : all;
    if (!showcaseMismatch(dir, reportPath, entries, root, lib.entrySurface)) continue;
    // the entry the check compares with: the newest of the report's surface (showcase.mjs)
    let surface;
    try {
      const t = JSON.parse(fs.readFileSync(reportPath, 'utf8'))?.environment?.tools ?? {};
      surface = t.ios ? 'ios' : t.emulator ? 'android' : t.chrome ? 'web' : undefined;
      if (!surface && JSON.parse(fs.readFileSync(reportPath, 'utf8'))?.mode === 'api') surface = 'api';
    } catch {
      surface = undefined;
    }
    const same = surface ? entries.filter((e) => lib.entrySurface(e) === surface) : entries;
    const entry = same[0];
    if (!entry) continue;
    const board = proof.board ? path.resolve(dir, proof.board) : undefined;
    const siblings = [
      ...SIBLINGS.map((n) => path.join(path.dirname(reportPath), n)),
      ...(board ? [board] : []),
    ].filter((f, i, a) => fs.existsSync(f) && a.indexOf(f) === i);
    plan.push({ pack: id, reportPath, siblings, entry });
  }
  return plan;
}

/**
 * Writes one item: the ledger's report.json as the committed report, and each sibling from the folder of the run's artifact
 * whose report has the same sha256. Returns '' when done, else why nothing was written.
 */
export function applyRefresh(item, download = ghDownload) {
  const src = path.join(item.entry.dir, item.entry.meta.report?.file ?? 'report.json');
  if (!fs.existsSync(src)) return `the ledger entry ${item.entry.key} has no report file`;
  const want = item.entry.meta.report?.sha256;
  if (want && sha256(src) !== want) return `the ledger entry ${item.entry.key}: report.json does not match its sha256`;
  const found = new Map();
  if (item.siblings.length) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-showcase-'));
    try {
      if (!download(item.entry.meta.run.id, tmp)) return `no artifact of run ${item.entry.meta.run.id} could be downloaded`;
      const reports = files(tmp).filter((f) => /\.json$/.test(f) && sha256(f) === sha256(src));
      for (const s of item.siblings) {
        const name = path.basename(s);
        const hit = reports.map((r) => path.join(path.dirname(r), name)).find((f) => fs.existsSync(f));
        if (!hit) return `run ${item.entry.meta.run.id}: no ${name} next to the report in its artifacts`;
        found.set(s, fs.readFileSync(hit));
      }
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  fs.copyFileSync(src, item.reportPath);
  for (const [f, body] of found) fs.writeFileSync(f, body);
  return '';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const code = path.resolve(import.meta.dirname, '..');
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const download = args.includes('--no-download') ? () => false : ghDownload;
  const only = args.filter((a) => !a.startsWith('--'));
  const lib = await import(path.join(code, 'dist/src/core/ledger/ledger.js'));
  const ledger = lib.loadLedgerFor(code);
  if (!ledger.root) {
    console.error('no proof ledger (run `rwa ledger pull` first)');
    process.exit(1);
  }
  let left = 0;
  for (const item of planRefresh(code, ledger, lib, only)) {
    const rel = path.relative(code, item.reportPath);
    if (!write) {
      console.log(`would refresh ${rel} from ledger run ${item.entry.meta.run.id}${item.siblings.length ? ` (+ ${item.siblings.map((s) => path.basename(s)).join(', ')})` : ''}`);
      continue;
    }
    const why = applyRefresh(item, download);
    if (why) {
      left++;
      console.log(`left as it is: ${rel}: ${why}`);
    } else console.log(`refreshed ${rel} from ledger run ${item.entry.meta.run.id}`);
  }
  process.exit(left ? 2 : 0);
}
