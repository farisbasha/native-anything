#!/usr/bin/env node
// Opens one GitHub issue per wanted migration (packs/wanted.yaml) that has no pack and no issue yet, labelled
// `pack-wanted`, `wanted:<category>` and `difficulty:<S|M|L>`, and writes each new issue number back into the entry.
//
//   npm run build
//   node scripts/wanted/open-issues.mjs                 # dry run (default): what it would open, nothing is sent
//   node scripts/wanted/open-issues.mjs --body <id>     # print the body of one issue
//   node scripts/wanted/open-issues.mjs --apply [--limit N] [--only id,id | --starters] [--repo owner/name]
//
// --starters: only the starter pairs in scripts/wanted/starters.txt (they also get the label `wanted:starter`).
//
// --apply needs `gh` logged in with write access. It is safe to run again: an entry with `issue:` is skipped, and an
// open or closed `pack-wanted` issue whose title carries the id is reused instead of opening a second one. It waits
// between issues (GitHub limits how fast content can be created) and saves the file after every issue, so a stopped
// run loses nothing.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const dist = path.join(root, 'dist/src');
if (!fs.existsSync(path.join(dist, 'cli.js'))) throw new Error('run `npm run build` first');
const { loadWanted, validateWanted, wantedRows, CATEGORIES, PROOF_MODES, WANTED_FILE } = await import(path.join(dist, 'core/packs/wanted.js'));
const { buildCatalog } = await import(path.join(dist, 'core/packs/catalog.js'));

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const value = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const apply = flag('--apply');
const repo = value('--repo') ?? 'farisbasha/rewrite-anything';
const limit = Number(value('--limit') ?? Infinity);
const starters = fs
  .readFileSync(path.join(root, 'scripts/wanted/starters.txt'), 'utf8')
  .split('\n')
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith('#'));
const only = flag('--starters') ? starters : value('--only')?.split(',').filter(Boolean);
const PAUSE_MS = Number(process.env.RWA_ISSUE_PAUSE_MS ?? 4000);

const file = loadWanted(root);
const errs = validateWanted(file, root);
if (errs.length) {
  console.error(`${WANTED_FILE} is not valid (rwa wanted --check):\n  ${errs.join('\n  ')}`);
  process.exit(1);
}
const rows = wantedRows(file, buildCatalog(root));
const titleOf = (r) => `Wanted migration: ${r.from.name} to ${r.to.name} (${r.id})`;
const labelsOf = (r) => [
  'pack-wanted',
  `wanted:${r.category}`,
  `difficulty:${r.difficulty}`,
  ...(starters.includes(r.id) ? ['wanted:starter'] : []),
];
const blob = (p) => `https://github.com/${repo}/blob/main/${p}`;

function bodyOf(r) {
  const L = [];
  L.push(`**${r.from.name} to ${r.to.name}**, from the [wanted catalogue](${blob(WANTED_FILE)}) (entry \`${r.id}\`).`, '');
  L.push(`**Why it matters.** ${r.why}${r.source ? ` ([source](${r.source}))` : ''}`, '');
  L.push('| | |', '| --- | --- |');
  L.push(`| Category | ${CATEGORIES[r.category]} |`);
  L.push(`| Difficulty | ${r.difficulty}: ${r.difficulty_why} |`);
  L.push(`| Proof | ${r.proof === 'gap' ? '' : PROOF_MODES[r.proof]}${r.gap ? `${r.proof === 'gap' ? '' : '. '}**Not provable with the judge today**: ${r.gap}` : ''} |`);
  if (r.note) L.push(`| Note | ${r.note} |`);
  L.push(`| Original to prove it on | ${r.sample ? `${r.sample.url} (${r.sample.licence}, checked when the entry was added; check it again)` : 'none suggested yet: pick a permissively licensed one and say which in this issue'} |`);
  if (r.needs_stack?.length) L.push(`| Stack playbooks | none yet for ${r.needs_stack.map((s) => r[s].name).join(' and ')}: a \`stack\` contribution can come first |`);
  L.push('');
  L.push('**How to take it**', '');
  L.push(`1. Comment "I'll take this" here. A claim with no pull request expires after 30 days ([claim rules](${blob('CONTRIBUTING.md')}#claim-a-wanted-migration)).`);
  L.push(`2. In a checkout: \`rwa new pack ${r.id}\`. It fills the pack from this entry and prints the card to follow.`);
  L.push(`3. Follow the card: [${r.card}](${blob(r.card)}). It says what done means for a pack.`);
  L.push('');
  L.push(`The status on the [wanted migrations page](https://farisbasha.github.io/rewrite-anything/migrations/wanted/) follows the pack and the proof ledger (in progress, experimental, verified); nobody types it.`);
  return L.join('\n');
}

const gh = (a, input) => execFileSync('gh', a, { encoding: 'utf8', input, stdio: ['pipe', 'pipe', 'inherit'] });

/** Write `issue: N` into the entry's block of packs/wanted.yaml, keeping the rest of the file as it is. */
function writeIssue(id, n) {
  const f = path.join(root, WANTED_FILE);
  const text = fs.readFileSync(f, 'utf8');
  const start = text.indexOf(`\n  - id: ${id}\n`);
  if (start < 0) throw new Error(`entry ${id} not found in ${WANTED_FILE}`);
  // The block ends at the next entry or at the next comment line (the category headings).
  const ends = ['\n  - id: ', '\n  #'].map((m) => text.indexOf(m, start + 1)).filter((i) => i >= 0);
  const end = ends.length ? Math.min(...ends) : text.length;
  const block = text.slice(start, end);
  if (/\n {4}issue: /.test(block)) return;
  const body = block.replace(/\n+$/, '');
  fs.writeFileSync(f, text.slice(0, start) + `${body}\n    issue: ${n}` + block.slice(body.length) + text.slice(end));
}

if (value('--body')) {
  const r = rows.find((x) => x.id === value('--body'));
  if (!r) throw new Error(`no entry ${value('--body')}`);
  console.log(`${titleOf(r)}\nlabels: ${labelsOf(r).join(', ')}\n\n${bodyOf(r)}`);
  process.exit(0);
}

const todo = rows.filter((r) => r.status === 'wanted' && !r.issue && (!only || only.includes(r.id))).slice(0, limit);
console.log(`${rows.length} entries; ${todo.length} need an issue on ${repo}${apply ? '' : ' (dry run: nothing is sent; add --apply)'}`);
if (!apply) {
  for (const r of todo) console.log(`  ${titleOf(r)}  [${labelsOf(r).join(', ')}]`);
  console.log(`\nExample body (--body ${todo[0]?.id ?? '<id>'}):\n`);
  if (todo[0]) console.log(bodyOf(todo[0]));
  process.exit(0);
}

const existing = JSON.parse(gh(['issue', 'list', '--repo', repo, '--label', 'pack-wanted', '--state', 'all', '--limit', '1000', '--json', 'number,title']));
const byId = new Map();
for (const i of existing) {
  const m = /\(([a-z0-9-]+)\)$/.exec(i.title);
  if (m) byId.set(m[1], i.number);
}
const labels = new Set(todo.flatMap(labelsOf));
for (const l of labels) gh(['label', 'create', l, '--repo', repo, '--force', '--color', l === 'pack-wanted' ? '0e8a16' : l === 'wanted:starter' ? '7057ff' : l.startsWith('wanted:') ? 'bfdadc' : 'd4c5f9']);

let opened = 0;
for (const r of todo) {
  let n = byId.get(r.id);
  if (!n) {
    const url = gh(['issue', 'create', '--repo', repo, '--title', titleOf(r), '--body-file', '-', ...labelsOf(r).flatMap((l) => ['--label', l])], bodyOf(r)).trim();
    n = Number(url.split('/').pop());
    opened++;
    console.log(`opened #${n} ${r.id}`);
    await new Promise((ok) => setTimeout(ok, PAUSE_MS));
  } else console.log(`reused #${n} ${r.id}`);
  writeIssue(r.id, n);
}
console.log(`\n${opened} issue(s) opened. Commit ${WANTED_FILE} (the new issue numbers) in a pull request.`);
