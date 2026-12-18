#!/usr/bin/env node
// Seeded-defect check of an API proof: plant ONE defect at a time in the port, rebuild, run `rwa prove api`, record
// whether the proof caught it. It uses the rig.sh contract only (docs/api-proofs.md): fetch, build-old (once), up,
// then per defect `build-new <copy of port/ with the patch>` + `restart new`, at the end a rebuild of the untouched port.
//
//   node scripts/api-proof/mutants.mjs <proof-dir> [--out results/mutants.json] [--only id,id] [--rwa-args "--noise-runs 0"]
//                                      [--no-up] [--keep] [--list]
//
// The patch table is <proof-dir>/rig/mutants.json (schema rewrite-anything/seeded-defect-patches@0): per defect an id,
// a file under the port's `root` folder (table field `root`, default `src`; `.` for a port without src/, such as Laravel), the `old` text (must occur exactly once) and its `new` text, a description and `expectedCaught`
// (false needs a `missReason`). A patch that does not apply, or a port that no longer builds, is an ERROR (exit 1):
// fix the table, it is never counted as a miss. A baseline run (no defect) always goes first and must be green.
// Exit codes: 0 every defect behaves as expected, 1 error (patch, build, run), 2 a result differs from `expectedCaught`.
// Findings that count: not waived, not noise, not cascades. Run it where the proof runs (Linux, Docker); it sends writes.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
const dirArg = argv.find((a, i) => !a.startsWith('--') && !['--out', '--only', '--rwa-args'].includes(argv[i - 1]));
if (!dirArg) {
  console.error('usage: node scripts/api-proof/mutants.mjs <proof-dir> [--out file] [--only id,id] [--rwa-args "..."] [--no-up] [--keep] [--list]');
  process.exit(1);
}
const pair = path.resolve(dirArg);
const proof = JSON.parse(fs.readFileSync(path.join(pair, 'proof.json'), 'utf8'));
const table = JSON.parse(fs.readFileSync(path.join(pair, 'rig/mutants.json'), 'utf8'));
const rig = path.join(pair, 'rig/rig.sh');
// the folder of the port the `file` of each defect is relative to; the same field test/api-mutants-table.test.ts reads
const srcRoot = typeof table.root === 'string' && table.root ? table.root : 'src';
const outFile = path.resolve(opt('out') ?? path.join(pair, proof.outDir, 'mutants.json'));
const only = opt('only') ? new Set(opt('only').split(',')) : undefined;
const rwa = (process.env.RWA ?? `node ${path.join(root, 'dist/src/cli.js')}`).split(' ');
const extra = (opt('rwa-args') ?? '').split(/\s+/).filter(Boolean);
const env = { ...process.env, PAIR_DIR: pair, RIG_DIR: process.env.RIG_DIR ?? path.join(pair, 'work') };
const log = (...a) => console.error(...a);

// `file` paths are relative to the table's `root` inside the port folder: "src" unless the table says otherwise ("." for a PHP port)
const patchRoot = typeof table.root === 'string' && table.root ? table.root : 'src';
const problems = [];
const bad = (m) => {
  problems.push(m);
  log(`ERROR ${m}`);
};
for (const d of table.defects) {
  if (d.expectedCaught === false && !d.missReason) bad(`${d.id}: expectedCaught false needs a missReason`);
  for (const k of ['id', 'defect', 'file', 'old', 'new'])
    if (typeof d[k] !== 'string' || (k !== 'new' && !d[k])) bad(`${d.id ?? '?'}: "${k}" must be a string`);
}
if (flag('list')) {
  for (const d of table.defects) console.log(`${d.id}\t${d.expectedCaught === false ? 'expected miss' : 'expected caught'}\t${d.defect}`);
  process.exit(problems.length ? 1 : 0);
}

const run = (cmd, args, o = {}) => spawnSync(cmd, args, { env, encoding: 'utf8', maxBuffer: 1 << 28, ...o });
const rigRun = (...args) => run(rig, args);
const tail = (r) => `${r.stdout ?? ''}${r.stderr ?? ''}`.slice(-600);

/** Copy of port/ without installed or built folders, with the patch applied. Returns {dir} or {error}. */
function patched(d) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-mutant-'));
  fs.cpSync(path.join(pair, proof.portDir), dir, {
    recursive: true,
    filter: (s) => !/(^|\/)(node_modules|dist|vendor)(\/|$)/.test(path.relative(path.join(pair, proof.portDir), s)),
  });
  if (!d) return { dir };
  const file = path.join(dir, patchRoot, d.file);
  if (!fs.existsSync(file)) return { dir, error: `file ${patchRoot}/${d.file} does not exist in ${proof.portDir}/` };
  const text = fs.readFileSync(file, 'utf8');
  const n = text.split(d.old).length - 1;
  if (n !== 1) return { dir, error: `patch does not apply: the old text occurs ${n} times in ${patchRoot}/${d.file} (needs exactly 1)` };
  fs.writeFileSync(file, text.replace(d.old, () => d.new));
  return { dir };
}

function prove(id) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), `rwa-mutant-out-${id}-`));
  const configFile = path.join(pair, proof.config);
  const r = run(rwa[0], [...rwa.slice(1), 'prove', 'api', '--config', configFile, '--out', out, ...extra]);
  const f = path.join(out, 'findings.json');
  if (!fs.existsSync(f)) return { error: `rwa prove api wrote no findings.json (exit ${r.status}): ${tail(r)}` };
  const all = JSON.parse(fs.readFileSync(f, 'utf8')).findings ?? [];
  const counted = all.filter((x) => !x.waiver && !x.noise && !x.cascade);
  return { counted, out };
}

const results = [];
let setupFailed = false;
const tmpDirs = [];
try {
  if (!flag('no-up')) {
    for (const step of [['fetch'], ['build-old'], ['build-new'], ['up']]) {
      log(`rig ${step.join(' ')}`);
      const r = rigRun(...step);
      if (r.status !== 0) {
        bad(`rig ${step.join(' ')} failed: ${tail(r)}`);
        setupFailed = true;
        break;
      }
    }
  }
  const list = [{ id: 'baseline-unmodified', defect: 'no defect (the run must stay green; a finding here is flakiness)', expectedCaught: false, baseline: true }, ...table.defects].filter(
    (d) => d.baseline || !only || only.has(d.id),
  );
  for (const d of setupFailed ? [] : list) {
    const entry = { id: d.id, defect: d.defect, expectedCaught: d.expectedCaught !== false };
    if (d.baseline) entry.expectedCaught = false;
    if (d.expectedCaught === false && d.missReason) entry.missReason = d.missReason;
    const p = patched(d.baseline ? undefined : d);
    tmpDirs.push(p.dir);
    if (p.error) {
      bad(`${d.id}: ${p.error}`);
      results.push({ ...entry, error: p.error });
      continue;
    }
    let step = rigRun('build-new', p.dir);
    if (step.status !== 0) {
      bad(`${d.id}: the patched port does not build: ${tail(step)}`);
      results.push({ ...entry, error: `the patched port does not build: ${tail(step)}` });
      continue;
    }
    step = rigRun('restart', 'new');
    if (step.status !== 0) {
      bad(`${d.id}: the patched port does not start: ${tail(step)}`);
      results.push({ ...entry, error: `the patched port does not start: ${tail(step)}` });
      continue;
    }
    const r = prove(d.id);
    if (r.error) {
      bad(`${d.id}: ${r.error}`);
      results.push({ ...entry, error: r.error });
      continue;
    }
    // evidence for the reason of a miss: the raw exchanges and findings of the run (RWA_KEEP_OUT=<dir>, one folder per missed defect)
    if (process.env.RWA_KEEP_OUT && r.counted.length === 0)
      fs.cpSync(r.out, path.join(process.env.RWA_KEEP_OUT, d.id), { recursive: true, filter: (f) => !f.endsWith('report.html') });
    // every run's findings (small), so a dirty baseline can be subtracted afterwards (defects-md.mjs --findings-dir)
    else if (process.env.RWA_KEEP_OUT) {
      fs.mkdirSync(path.join(process.env.RWA_KEEP_OUT, d.id), { recursive: true });
      fs.copyFileSync(path.join(r.out, 'findings.json'), path.join(process.env.RWA_KEEP_OUT, d.id, 'findings.json'));
    }
    const first = r.counted[0];
    results.push({
      ...entry,
      caught: r.counted.length > 0,
      firstFinding: first?.summary ?? '',
      findings: r.counted.length,
      top: r.counted.slice(0, 4).map((x) => x.summary),
    });
    log(`${d.id}: ${r.counted.length ? 'caught' : 'MISSED'} (${r.counted.length}) ${first?.summary?.slice(0, 110) ?? ''}`);
  }
} finally {
  if (!setupFailed && !flag('no-up')) {
    // leave the image of the untouched port behind, not the last planted defect
    const r = rigRun('build-new');
    if (r.status !== 0) log(`warning: rebuilding the untouched port failed: ${tail(r)}`);
  }
  for (const d of tmpDirs) fs.rmSync(d, { recursive: true, force: true });
  if (!flag('keep') && !flag('no-up')) rigRun('down');
}

const mismatches = results.filter((r) => r.caught !== undefined && r.caught !== r.expectedCaught);
const doc = { schema: 'rewrite-anything/seeded-defects@0', pair: table.pair, mutants: results };
if (problems.length === 0) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, `${JSON.stringify(doc, null, 2)}\n`);
  log(`wrote ${outFile}`);
} else log('NOT written: fix the errors above (a defect that cannot be planted is not a miss)');
const planted = results.filter((r) => !r.id.startsWith('baseline'));
log(`caught ${planted.filter((r) => r.caught).length} of ${planted.length}; unexpected: ${mismatches.map((m) => m.id).join(', ') || 'none'}`);
process.exit(problems.length ? 1 : mismatches.length ? 2 : 0);
