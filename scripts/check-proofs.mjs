#!/usr/bin/env node
// Tier 2: re-validate the proof every pack points at, and the ledger behind every status.
//  - the committed showcase report a pack links is a valid proof report v0, and its board file exists
//  - every ledger entry of the pack is intact (report hash matches) and, with GH_TOKEN, `migrated` entries name a green run
//    of this repository; with --attest, attested entries also pass `gh attestation verify`
//  - a pack the ledger counts as verified or stable passes `rwa pack check --strict`
//  - brand/posters/pack-status.json (the packs a poster may claim a verdict for) equals the packs that have a poster and
//    that the ledger counts as verified or stable
//  - the committed showcase report of a pack with ledger entries shows the same result as the first application's latest
//    deciding entry (total, pass, candidate, close, fail, verdict), or names the ledger run it shows with a line
//    `Showcase run: <run id>` in the pack's proof README (and then matches that entry)
// The ledger is the `proofs` branch (rwa ledger pull). Without it the ledger checks are skipped with a warning.
// Usage: node scripts/check-proofs.mjs [--attest] [pack-id ...]   (default: every pack)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

const root = path.resolve(import.meta.dirname, '..');
const cli = path.join(root, 'dist/src/cli.js');
const args = process.argv.slice(2);
const attest = args.includes('--attest');
const only = args.filter((a) => !a.startsWith('--'));
const packs = fs
  .readdirSync(path.join(root, 'packs'))
  .filter((d) => fs.existsSync(path.join(root, 'packs', d, 'pack.yaml')))
  .filter((d) => only.length === 0 || only.includes(d));
const { loadLedgerFor, decidingEntries, entryApp, PRIMARY_APP } = await import(path.join(root, 'dist/src/core/ledger/ledger.js'));
const { checkPack } = await import(path.join(root, 'dist/src/core/packs/check.js'));
const REPO = 'farisbasha/rewrite-anything';
let bad = 0;
const fail = (id, msg) => {
  console.error(`FAIL ${id}: ${msg}`);
  bad++;
};
const rwa = (...a) => spawnSync('node', [cli, ...a], { cwd: root, encoding: 'utf8' });
const SUMMARY_KEYS = ['total', 'pass', 'candidate', 'close', 'fail', 'verdict'];
const shown = (summary) => SUMMARY_KEYS.map((k) => `${k} ${summary?.[k]}`).join(', ');
const sameSummary = (a, b) => SUMMARY_KEYS.every((k) => a?.[k] === b?.[k]);
/** Why the committed showcase report contradicts the ledger, or '' when it does not (or there is no ledger entry). */
function showcaseMismatch(packDir, reportPath, entries) {
  if (entries.length === 0 || !fs.existsSync(reportPath)) return '';
  let report;
  try {
    report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  } catch {
    return '';
  }
  const latest = entries[0];
  if (sameSummary(report.summary, latest.report?.summary)) return '';
  const readme = path.join(packDir, 'proof', 'README.md');
  const named = fs.existsSync(readme) ? /^Showcase run:\s*`?(\d+)`?/m.exec(fs.readFileSync(readme, 'utf8'))?.[1] : undefined;
  const rel = path.relative(root, reportPath);
  if (named) {
    const e = entries.find((x) => x.meta.run.id === named);
    if (!e) return `${rel} says it shows run ${named}, which is not a deciding ledger entry of this pack`;
    if (sameSummary(report.summary, e.report?.summary)) return '';
    return `${rel} (${shown(report.summary)}) does not match ledger run ${named} (${shown(e.report?.summary)})`;
  }
  return `${rel} shows ${shown(report.summary)} but the latest ledger entry (run ${latest.meta.run.id}) shows ${shown(latest.report?.summary)}. Replace the report with that run's artifact, or add a line "Showcase run: <run id>" to proof/README.md naming the ledger run it shows`;
}
const ledger = loadLedgerFor(root);
if (!ledger.root) console.warn('no proof ledger (run `rwa ledger pull`): ledger checks skipped, every pack counts as experimental');

for (const id of packs) {
  const dir = path.join(root, 'packs', id);
  const m = YAML.parse(fs.readFileSync(path.join(dir, 'pack.yaml'), 'utf8'));
  const proof = m.proof ?? {};
  if (proof.report) {
    const r = rwa('report', 'validate', path.resolve(dir, proof.report));
    if (r.status !== 0) fail(id, `showcase report invalid: ${proof.report}\n${r.stdout}${r.stderr}`);
    if (proof.board && !fs.existsSync(path.resolve(dir, proof.board))) fail(id, `showcase board missing: ${proof.board}`);
  }
  if (proof.report) {
    // The committed report shows the pack's first application. Another application's entries are judged by the status
    // ladder (every application's newest proof must pass), not compared with this report.
    const all = decidingEntries(ledger, id);
    const first = all.filter((e) => entryApp(e) === PRIMARY_APP);
    const msg = showcaseMismatch(dir, path.resolve(dir, proof.report), first.length ? first : all);
    if (msg) fail(id, msg);
  }
  for (const e of ledger.forPack(id)) {
    if (!e.counts) {
      fail(id, `ledger entry ${e.key} does not count: ${e.problems.join('; ')}`);
      continue;
    }
    if (e.meta.provenance === 'migrated' && process.env.GH_TOKEN) {
      const mm = /actions\/runs\/(\d+)/.exec(e.meta.run.url);
      const r = spawnSync('gh', ['api', `repos/${REPO}/actions/runs/${mm?.[1]}`, '--jq', '.conclusion'], { encoding: 'utf8' });
      if (r.status !== 0 || r.stdout.trim() !== 'success') fail(id, `migrated entry ${e.key}: CI run is not green (${r.stdout.trim() || r.stderr.trim()})`);
    }
  }
  if (attest && ledger.root) {
    const v = rwa('ledger', 'verify', '--ledger', ledger.root, '--attest');
    if (v.status !== 0) fail(id, `ledger verify --attest\n${v.stdout}${v.stderr}`);
  }
  const res = checkPack(dir, { ledger });
  if (res.effective && res.effective !== 'experimental') {
    const r = rwa('pack', 'check', dir, '--strict', '--ledger', ledger.root);
    if (r.status !== 0) fail(id, `pack check --strict\n${r.stdout}${r.stderr}`);
  }
  console.log(`${bad ? '' : 'ok   '}${id} (${res.effective}${res.flags.length ? `, ${res.flags.join(', ')}` : ''})`);
}
if (ledger.root && only.length === 0) {
  const posterPacks = fs
    .readdirSync(path.join(root, 'brand/posters/packs'))
    .map((f) => /^pack-(.+)-light\.png$/.exec(f)?.[1])
    .filter(Boolean);
  const want = posterPacks.filter((id) => {
    const eff = checkPack(path.join(root, 'packs', id), { ledger }).effective;
    return eff === 'verified' || eff === 'stable';
  });
  const have = JSON.parse(fs.readFileSync(path.join(root, 'brand/posters/pack-status.json'), 'utf8')).verified;
  if ([...want].sort().join() !== [...have].sort().join())
    fail('posters', `brand/posters/pack-status.json lists [${have}] but the ledger counts [${want}] as verified among the packs with a poster. Fix the file, then rebuild the posters (npm run build in brand/): a poster may claim a verdict only for a verified pack`);
}
process.exit(bad ? 1 : 0);
