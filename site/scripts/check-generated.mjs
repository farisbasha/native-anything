// Fails when the generated site pages cannot be rebuilt from the repository, or no longer match it.
// The pages are build output (git-ignored): what goes stale is the generator against the packs, reports and ledger, so
// this check renders every page in memory from the current files and verifies it.
//   - every pack folder has a page and a matrix row, and nothing else has
//   - every number on a page equals the number in the report file it came from
//   - a pack the ledger counts as verified has a report, a ledger run and numbers; a ledger run says what the page says
//   - rendering twice gives the same text (a page must be a function of the inputs)
//   - no unfilled placeholder, no banned word (see `banned`), no scaffold TODO leaks into a page
// Needs `npm run build` in the repository root first. Run it with `rwa ledger pull` done to include the ledger checks.
import fs from 'node:fs';
import path from 'node:path';
import { loadModel } from './lib/model.mjs';
import { evidencePage, matrixRows, packPage, wantedPageRows } from './lib/render.mjs';
import { startPages } from './lib/start.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const dist = path.join(root, 'dist/src');
if (!fs.existsSync(path.join(dist, 'cli.js'))) throw new Error('run `npm run build` in the repository root first');
const BASE = '/rewrite-anything';
const REPO = 'https://github.com/farisbasha/rewrite-anything';

const problems = [];
const fail = (m) => problems.push(m);

const model = await loadModel({ root, dist, base: BASE, repo: REPO });
const again = await loadModel({ root, dist, base: BASE, repo: REPO });
const folders = fs.readdirSync(path.join(root, 'packs')).filter((d) => fs.existsSync(path.join(root, 'packs', d, 'pack.yaml')));
const ids = model.packs.map((p) => p.id).sort();
if (JSON.stringify(ids) !== JSON.stringify([...folders].sort())) fail(`packs on disk (${folders.length}) and packs in the model (${ids.length}) differ`);

const rows = matrixRows(model);
if (rows.length !== folders.length) fail(`the matrix has ${rows.length} rows for ${folders.length} packs`);

const pages = new Map(model.packs.map((p) => [`migrations/${p.id}.md`, packPage(p, model)]));
pages.set('evidence.md', evidencePage(model));
for (const [k, v] of Object.entries(startPages(root, (t) => t, BASE))) pages.set(k, v);

for (const p of model.packs) {
  const text = pages.get(`migrations/${p.id}.md`);
  const rel = p.reportPath;
  if (rel && fs.existsSync(path.join(root, rel))) {
    const r = JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
    // With a ledger entry the page shows the attested report; the committed one must agree (scripts/check-proofs.mjs says how to fix a mismatch).
    if (!p.run && p.report && (p.report.total !== r.summary.total || p.report.pass !== r.summary.pass)) fail(`${p.id}: the page shows ${p.report.pass} of ${p.report.total}, the report file ${r.summary.pass} of ${r.summary.total}`);
  }
  if (p.report && !text.includes(`${p.report.pass} of ${p.report.total}`)) fail(`${p.id}: the page does not show its own numbers`);
  if (model.ledgerRead && p.status !== 'experimental') {
    if (!p.report) fail(`${p.id} is ${p.status} but has no proof report to show`);
    if (!p.run) fail(`${p.id} is ${p.status} but has no ledger run to link`);
    if (p.run && p.report && p.run.provenance === 'attested' && !text.includes('gh attestation verify')) fail(`${p.id}: an attested entry shows no verify command`);
  }
  if (p.status === 'experimental' && /Verified by the proof ledger/.test(text)) fail(`${p.id}: an experimental pack is described as verified`);
}
if (JSON.stringify(rows) !== JSON.stringify(matrixRows(again))) fail('the matrix is not a function of its inputs');
for (const p of again.packs) if (pages.get(`migrations/${p.id}.md`) !== packPage(p, again)) fail(`${p.id}: the page differs between two renders`);

// Wanted migrations: one row per entry, statuses joined from the packs (a pack folder never shows as wanted or claimed).
const wanted = wantedPageRows(model);
const wantedFile = fs.readFileSync(path.join(root, 'packs/wanted.yaml'), 'utf8');
const wantedIds = [...wantedFile.matchAll(/^ {2}- id: (\S+)$/gm)].map((m) => m[1]);
if (wanted.length !== wantedIds.length) fail(`the wanted page has ${wanted.length} rows for ${wantedIds.length} entries`);
for (const w of wanted) {
  const hasPack = folders.includes(w.id);
  if (hasPack && (w.status === 'wanted' || w.status === 'claimed')) fail(`${w.id}: a pack exists but the wanted page says ${w.status}`);
  if (!hasPack && w.status !== 'wanted' && w.status !== 'claimed') fail(`${w.id}: no pack, but the wanted page says ${w.status}`);
}
if (JSON.stringify(wanted) !== JSON.stringify(wantedPageRows(again))) fail('the wanted page is not a function of its inputs');
pages.set('wanted.json', JSON.stringify(wanted));

// The retired word is spelled in two pieces so that the repository-wide old-name guard does not trip on this file.
const banned = [new RegExp(`\\b${'par'}${'ity'}\\b`, 'i'), /@@[A-Z_]+@@/, /undefined|\[object Object\]|NaN/];
for (const [k, text] of pages) if (k.startsWith('migrations/') && /TODO\(pack\)/.test(text)) fail(`${k}: scaffold TODO leaked`);
for (const [k, text] of pages) for (const re of banned) if (re.test(text)) fail(`${k}: matches ${re}`);

if (!model.ledgerRead) console.warn('no proof ledger (run `rwa ledger pull`): the ledger checks were skipped');
if (problems.length) {
  console.error(`${problems.length} problem(s) with the generated site pages:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log(`generated site pages ok (${model.packs.length} packs, ${model.entries.length} ledger entries, ${pages.size} pages)`);
