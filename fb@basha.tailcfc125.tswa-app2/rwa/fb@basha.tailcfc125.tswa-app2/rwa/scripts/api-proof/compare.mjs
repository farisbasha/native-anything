#!/usr/bin/env node
// Compare a fresh parity report with the committed one: same corpus, same verdict, same counts?
// Usage: compare.mjs <committed> <fresh> [--strict]   (--strict: exit 1 on any difference; default: print only)
import fs from 'node:fs';

const [committedPath, freshPath, flag] = process.argv.slice(2);
if (!fs.existsSync(committedPath)) {
  console.log(`no committed report at ${committedPath}: nothing to compare`);
  process.exit(0);
}
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const a = read(committedPath);
const b = read(freshPath);
const row = (r) => ({
  total: r.summary?.total,
  pass: r.summary?.pass,
  candidate: r.summary?.candidate,
  close: r.summary?.close,
  fail: r.summary?.fail,
  verdict: r.summary?.verdict,
  corpus: r.corpus?.count,
  noiseDifferingRequests: r.noiseFloor?.differing ?? r.noiseFloor?.apiDiffering,
});
const x = row(a);
const y = row(b);
let differs = 0;
const lines = ['| field | committed | this run |', '|---|---|---|'];
for (const k of Object.keys(x)) {
  const same = JSON.stringify(x[k]) === JSON.stringify(y[k]);
  if (!same) differs++;
  lines.push(`| ${k} | ${x[k]} | ${y[k]}${same ? '' : ' (differs)'} |`);
}
const text = lines.join('\n');
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY)
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n#### Committed report vs this run\n${text}\n`);
if (differs && flag === '--strict') process.exit(1);
