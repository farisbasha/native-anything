#!/usr/bin/env node
// README facts that must not go stale, generated from the files they come from.
//   node scripts/readme-facts.mjs            check: exit 1 when the README differs (CI runs this through test/readme-facts.test.ts)
//   node scripts/readme-facts.mjs --write    rewrite the README (run it when you bump the version or refresh the Streakly proof)
// Two facts: the version in the banner (package.json) and the Streakly results table (the committed board.json).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPORT = 'examples/streakly-swiftui/parity/board.json';
const REPORT_LINK = 'examples/streakly-swiftui/parity/parity-report.v0.json';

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

export function syncReadme(readme, { version, board }) {
  let out = readme.replace(/(format may still change \(`)[^`]*(`\))/, `$1${version}$2`);
  const table = streaklyTable(board);
  out = out.replace(
    /<!-- readme:streakly:start -->[\s\S]*?<!-- readme:streakly:end -->/,
    `<!-- readme:streakly:start -->\n${table}\n<!-- readme:streakly:end -->`,
  );
  return out;
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const file = path.join(root, 'README.md');
  const readme = fs.readFileSync(file, 'utf8');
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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
export { REPORT_LINK };
