#!/usr/bin/env node
// Tier 2: re-validate the proof every pack points at, and the ledger behind every status.
//  - the committed showcase report a pack links is a valid proof report v0, and its board file exists
//  - every ledger entry of the pack is intact (report hash matches) and, with GH_TOKEN, `migrated` entries name a green run
//    of this repository; with --attest, attested entries also pass `gh attestation verify`
//  - a pack the ledger counts as verified or stable passes `rwa pack check --strict`
//  - brand/posters/pack-status.json (the packs a poster may claim a verdict for) equals the packs that have a poster and
//    that the ledger counts as verified or stable, and every verdict in brand/posters/facts.json is the ledger's
//  - the committed showcase report of a pack with ledger entries shows the same result as the first application's latest
//    deciding entry (total, pass, candidate, close, fail, verdict), or names the ledger run it shows with a line
//    `Showcase run: <run id>` in the pack's proof README (and then matches that entry)
//  - the README's table of verified packs lists no pack the ledger does not back
// The ledger is the `proofs` branch (rwa ledger pull). Without it the ledger checks are skipped with a warning.
// Usage: node scripts/check-proofs.mjs [--attest] [--pr] [--json <file>] [pack-id ...]   (default: every pack)
//   --pr     in a pull request's CI job: the ledger moves without a pull request, so a disagreement between the ledger and
//            the repository that was there before and that the pull request does not touch is a warning, not a failure. Anything
//            the pull request adds or touches still fails (scripts/ledger-claims.mjs has the rule). Without --pr, every
//            disagreement fails: main pushes and ledger-drift.yml run it that way.
//   --json   write the findings to a file
//   --tree   internal: check this other checkout with this checkout's code (the base of the pull request)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { decide, prContext } from './ledger-claims.mjs';
import { showcaseMismatch, shownEntry } from './showcase.mjs';
import { packTable } from './readme-facts.mjs';

const code = path.resolve(import.meta.dirname, '..');
const cli = path.join(code, 'dist/src/cli.js');
const args = process.argv.slice(2);
const take = (flag) => {
  const i = args.indexOf(flag);
  return i < 0 ? undefined : path.resolve(args.splice(i, 2)[1]);
};
const jsonFile = take('--json');
const root = take('--tree') ?? code;
const attest = args.includes('--attest');
const only = args.filter((a) => !a.startsWith('--'));
const packs = fs
  .readdirSync(path.join(root, 'packs'))
  .filter((d) => fs.existsSync(path.join(root, 'packs', d, 'pack.yaml')))
  .filter((d) => only.length === 0 || only.includes(d));
const { loadLedgerFor, decidingEntries, entryApp, entrySurface, PRIMARY_APP } = await import(path.join(code, 'dist/src/core/ledger/ledger.js'));
const { checkPack } = await import(path.join(code, 'dist/src/core/packs/check.js'));
const REPO = 'farisbasha/rewrite-anything';
/** Every problem found. `about` is missing for a problem of the repository alone; those always fail. */
const findings = [];
const fail = (id, msg) => findings.push({ key: `${id}: repository`, pack: id, message: msg });
/** A disagreement between the ledger and the repository: `check` + pack identify it, `paths` are the files that make the claim. */
const disagree = (check, id, msg, paths = []) =>
  findings.push({ key: `${id}: ${check}`, pack: id, message: msg, about: check, paths: [`packs/${id}/`, ...paths] });
const rwa = (...a) => spawnSync('node', [cli, ...a], { cwd: root, encoding: 'utf8' });
const ledger = loadLedgerFor(root);
if (!ledger.root) console.warn('no proof ledger (run `rwa ledger pull`): ledger checks skipped, every pack counts as experimental');
// Name the ledger state read, so a check that turns red without a code change can be traced to the ledger commit it read.
else {
  const f = path.join(ledger.root, '.commit');
  const sha = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '';
  console.log(`proof ledger: ${path.relative(root, ledger.root) || '.'} at ${sha || 'an unknown commit (pulled before rwa ledger pull wrote .commit)'}`);
}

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
    const msg = showcaseMismatch(dir, path.resolve(dir, proof.report), first.length ? first : all, root, entrySurface);
    if (msg) disagree('showcase report', id, msg, [path.relative(root, path.resolve(dir, proof.report))]);
  }
  for (const e of ledger.forPack(id)) {
    if (!e.counts) {
      disagree(`entry ${e.key}`, id, `ledger entry ${e.key} does not count: ${e.problems.join('; ')}`);
      continue;
    }
    if (e.meta.provenance === 'migrated' && process.env.GH_TOKEN) {
      const mm = /actions\/runs\/(\d+)/.exec(e.meta.run.url);
      const r = spawnSync('gh', ['api', `repos/${REPO}/actions/runs/${mm?.[1]}`, '--jq', '.conclusion'], { encoding: 'utf8' });
      if (r.status !== 0 || r.stdout.trim() !== 'success') disagree(`migrated ${e.key}`, id, `migrated entry ${e.key}: CI run is not green (${r.stdout.trim() || r.stderr.trim()})`);
    }
  }
  if (attest && ledger.root) {
    const v = rwa('ledger', 'verify', '--ledger', ledger.root, '--attest');
    if (v.status !== 0) disagree('attestation', id, `ledger verify --attest\n${v.stdout}${v.stderr}`);
  }
  const res = checkPack(dir, { ledger });
  if (res.effective && res.effective !== 'experimental') {
    const r = rwa('pack', 'check', dir, '--strict', '--ledger', ledger.root);
    if (r.status !== 0) disagree('pack check --strict', id, `pack check --strict\n${r.stdout}${r.stderr}`);
  }
  console.log(`${findings.some((f) => f.pack === id) ? '     ' : 'ok   '}${id} (${res.effective}${res.flags.length ? `, ${res.flags.join(', ')}` : ''})`);
}
/** The ledger's reason for a pack's status, with the run that decided it. */
function why(id) {
  const r = checkPack(path.join(root, 'packs', id), { ledger });
  if (!r.demotions.length) return '';
  // "N error(s) in this check" alone does not say which: name each error finding
  const errors = r.findings.filter((f) => f.level === 'error').map((f) => `${f.code}: ${f.message}`);
  return `. Ledger: ${r.demotions[0]}${errors.length ? ` (${errors.join('; ')})` : ''}`;
}
if (ledger.root && only.length === 0) {
  const posterPacks = fs
    .readdirSync(path.join(root, 'brand/posters/packs'))
    .map((f) => /^pack-(.+)\.png$/.exec(f)?.[1])
    .filter(Boolean);
  const want = posterPacks.filter((id) => {
    const eff = checkPack(path.join(root, 'packs', id), { ledger }).effective;
    return eff === 'verified' || eff === 'stable';
  });
  const have = JSON.parse(fs.readFileSync(path.join(root, 'brand/posters/pack-status.json'), 'utf8')).verified;
  for (const id of posterPacks.filter((x) => want.includes(x) !== have.includes(x)))
    disagree(
      'poster',
      id,
      `brand/posters/pack-status.json ${have.includes(id) ? 'lists it as verified but the ledger does not' : 'does not list it but the ledger counts it as verified'}. Fix the file, then rebuild the posters (npm run build in brand/): a poster may claim a verdict only for a verified pack${why(id)}`,
      ['brand/posters/pack-status.json', `brand/posters/packs/pack-${id}.png`],
    );
  const unknown = have.filter((id) => !posterPacks.includes(id));
  if (unknown.length) fail('posters', `brand/posters/pack-status.json lists packs without a poster: ${unknown.join(', ')}`);
  // The poster numbers (brand/posters/facts.json): a verdict only for a pack the ledger counts as verified, and the
  // numbers of the latest deciding run.
  const factsFile = path.join(root, 'brand/posters/facts.json');
  const facts = fs.existsSync(factsFile) ? JSON.parse(fs.readFileSync(factsFile, 'utf8')).packs : {};
  for (const [id, f] of Object.entries(facts)) {
    if (!f.verdict || !fs.existsSync(path.join(root, 'packs', id, 'pack.yaml'))) continue;
    const eff = checkPack(path.join(root, 'packs', id), { ledger }).effective;
    const showcase = YAML.parse(fs.readFileSync(path.join(root, 'packs', id, 'pack.yaml'), 'utf8')).proof?.report;
    const shown = shownEntry(decidingEntries(ledger, id), { entryApp, PRIMARY_APP, entrySurface }, showcase ? path.join(root, 'packs', id, showcase) : undefined);
    const s = shown?.report?.summary;
    const ok = (eff === 'verified' || eff === 'stable') && s && s.pass === f.verdict.pass && s.total === f.verdict.total;
    if (!ok)
      disagree(
        'poster',
        id,
        `brand/posters/facts.json shows ${f.verdict.pass} of ${f.verdict.total} but the ledger has ${s ? `${s.pass} of ${s.total}` : 'no deciding run'} (${eff}). Run node build.mjs facts, then node build.mjs, in brand/${why(id)}`,
        ['brand/posters/facts.json'],
      );
  }
  // The proof posters (brand/posters/proof/): every number they print is their ledger entry's, through the snapshot
  // brand/posters/proof-entries.json; a snapshot that differs from the entry in the ledger fails.
  const proofFile = path.join(root, 'brand/posters/proof-entries.json');
  if (fs.existsSync(proofFile)) {
    const { deriveProofEntry, diffProofEntry } = await import(path.join(code, 'brand/src/proof-entry.mjs'));
    for (const [key, snap] of Object.entries(JSON.parse(fs.readFileSync(proofFile, 'utf8')).entries ?? {})) {
      const id = key.split('/')[0];
      let msg;
      try {
        const d = diffProofEntry(snap, deriveProofEntry(ledger.root, key));
        if (d.length) msg = `brand/posters/proof-entries.json differs from ledger entry ${key}: ${d.join('; ')}`;
      } catch (err) {
        msg = `brand/posters/proof-entries.json shows ledger entry ${key}: ${err.message}`;
      }
      if (msg) disagree('proof poster', id, `${msg}. Run node build.mjs facts, then node build.mjs, in brand/`, ['brand/posters/proof-entries.json', 'brand/posters/proof/']);
    }
  }
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const { over, next } = await packTable(root, readme, ledger);
  for (const id of over)
    disagree('README', id, `the README lists it as verified but the ledger does not back it${why(id)}`, ['README.md#packs']);
  if (!over.length && next !== readme)
    console.log('notice: the README pack table is behind the ledger; run node scripts/readme-facts.mjs --packs --write');
}

const ctx = args.includes('--pr') ? prContext(code, import.meta.filename) : undefined;
const { blocking, warnings } = findings.length ? decide(findings, ctx?.(), ctx !== undefined) : { blocking: [], warnings: [] };
for (const f of warnings) {
  console.log(`WARN ${f.key}: ${f.message}`);
  console.log(`::warning title=Proof ledger: ${f.pack}::${f.message.split('\n')[0]} (not caused by this pull request, so it does not fail here; main reports it)`);
}
for (const f of blocking) {
  console.error(`FAIL ${f.key}: ${f.message}`);
  if (process.env.GITHUB_ACTIONS && root === code) console.log(`::error title=Proof check: ${f.pack}::${f.message.split('\n')[0]}`);
}
if (jsonFile) fs.writeFileSync(jsonFile, JSON.stringify(findings, null, 2));
process.exit(blocking.length ? 1 : 0);
