#!/usr/bin/env node
// README facts that must not go stale, generated from the files they come from.
//   node scripts/readme-facts.mjs            check: exit 1 when the README differs (CI runs this through test/readme-facts.test.ts)
//   node scripts/readme-facts.mjs --write    rewrite the README (run it when you bump the version or refresh the Streakly proof)
//   node scripts/readme-facts.mjs --packs [--write]
//                                            the verified-pack table, from the proof ledger (RWA_LEDGER or ./proofs, after
//                                            `rwa ledger pull`; needs `npm run build`). Check: exit 1 when the README lists a
//                                            pack the ledger does not back; a pack verified since is only a notice (the
//                                            ledger moves without a pull request, so that must not fail unrelated PRs).
// Two facts without the ledger: the version in the banner (package.json) and the Streakly results table (board.json).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist/src/core');
const REPORT = 'examples/streakly-swiftui/proof/board.json';
const REPORT_LINK = 'examples/streakly-swiftui/proof/proof-report.v0.json';

// The README names the screens in its own words; the id and route come from the report.
const LABELS = {
  settings: 'Settings',
  new: 'New habit',
  edit: 'Edit habit',
  today: 'Today (3 seeded habits)',
  habit: 'Habit detail (stats, weekly chart, top of calendar)',
};
const ORDER = ['settings', 'new', 'edit', 'today', 'habit'];

const pct = (n) => `${n.toFixed(2)}%`;

export function streaklyTable(board) {
  const byId = new Map(board.screens.map((s) => [s.screen, s]));
  const unknown = board.screens.filter((s) => !LABELS[s.screen]).map((s) => s.screen);
  if (unknown.length) throw new Error(`readme-facts: no README label for screen(s) ${unknown.join(', ')}; add them to LABELS`);
  const rows = ORDER.filter((id) => byId.has(id)).map((id) => {
    const s = byId.get(id);
    const f = s.frames;
    return `| ${LABELS[id]} | \`${s.route}\` | ${pct(s.firstInk)} | ${pct(s.ink)} | ${f.withinPt} + ${f.textBox} of ${f.rnElements} | ${s.iterations} | ${s.status.toUpperCase()} |`;
  });
  return [
    '| Screen | Route | First run ink | Final ink | Elements: within 2 pt + text-box rule | Runs | Status |',
    '|---|---|---|---|---|---|---|',
    ...rows,
  ].join('\n');
}

const VERSION_RE = /(format may still change \(`)[^`]*(`\))/;
const STREAKLY_RE = /<!-- readme:streakly:start -->[\s\S]*?<!-- readme:streakly:end -->/;
const PACKS_RE = /<!-- readme:packs:start -->[\s\S]*?<!-- readme:packs:end -->/;

export function syncReadme(readme, { version, board }) {
  // A moved sentence or marker would make the replace a silent no-op and the check always pass: refuse instead.
  if (!VERSION_RE.test(readme)) throw new Error('readme-facts: the banner sentence "format may still change (`<version>`)" is missing');
  if (!STREAKLY_RE.test(readme)) throw new Error('readme-facts: the readme:streakly:start/end markers are missing');
  let out = readme.replace(VERSION_RE, `$1${version}$2`);
  const table = streaklyTable(board);
  out = out.replace(STREAKLY_RE, `<!-- readme:streakly:start -->\n${table}\n<!-- readme:streakly:end -->`);
  return out;
}

/** Replace the verified-pack table (text from `verifiedPackTable`). */
export function syncPacks(readme, table) {
  if (!PACKS_RE.test(readme)) throw new Error('readme-facts: the readme:packs:start/end markers are missing');
  return readme.replace(PACKS_RE, `<!-- readme:packs:start -->\n${table}\n<!-- readme:packs:end -->`);
}

/** The README with the table the ledger backs, the packs it lists without backing, and the verified ones it leaves out. */
export async function packTable(root, readme, ledger) {
  const { buildCatalog } = await import(path.join(DIST, 'packs/catalog.js'));
  const { verifiedPackTable, compareListed } = await import(path.join(DIST, 'packs/readme-table.js'));
  const entries = buildCatalog(root, { ledger });
  return { next: syncPacks(readme, verifiedPackTable(entries)), ...compareListed(packBlock(readme), entries) };
}

/** The README's pack table as committed. */
export const packBlock = (readme) => PACKS_RE.exec(readme)?.[0] ?? '';

async function packs(root, file, readme) {
  if (!fs.existsSync(DIST)) throw new Error('readme-facts --packs: run `npm run build` first');
  const { loadLedger, resolveLedgerDir } = await import(path.join(DIST, 'ledger/ledger.js'));
  const dir = resolveLedgerDir(root);
  if (!dir) {
    console.error('readme-facts --packs: no ledger (run `node dist/src/cli.js ledger pull` or set RWA_LEDGER)');
    process.exit(1);
  }
  const { next, over, missing } = await packTable(root, readme, loadLedger(dir));
  if (process.argv.includes('--write')) {
    if (next !== readme) fs.writeFileSync(file, next);
    console.log(next === readme ? 'README pack table already current' : 'README pack table updated');
    return;
  }
  if (over.length) {
    console.error(`README lists packs the proof ledger does not back: ${over.join(', ')}. Run: node scripts/readme-facts.mjs --packs --write`);
    process.exit(1);
  }
  if (next !== readme)
    console.log(
      `notice: the README pack table differs from the ledger${missing.length ? ` (verified since: ${missing.join(', ')})` : ''}; run node scripts/readme-facts.mjs --packs --write`,
    );
  else console.log('README pack table current');
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const file = path.join(root, 'README.md');
  const readme = fs.readFileSync(file, 'utf8');
  if (process.argv.includes('--packs')) return packs(root, file, readme);
  const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  const board = JSON.parse(fs.readFileSync(path.join(root, REPORT), 'utf8'));
  const next = syncReadme(readme, { version, board });
  if (process.argv.includes('--write')) {
    if (next !== readme) fs.writeFileSync(file, next);
    console.log(next === readme ? 'README facts already current' : 'README facts updated');
    return;
  }
  if (next !== readme) {
    console.error('README facts are stale (version banner or Streakly table). Run: node scripts/readme-facts.mjs --write');
    process.exit(1);
  }
  console.log('README facts current');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
export { REPORT_LINK };
