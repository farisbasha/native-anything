#!/usr/bin/env node
// Re-scores a committed discover report offline (no agent run) with the current rubric: scoreRow over each row's stored
// `discover` facts. Writes the rescored rows as JSONL and prints what changed; then build the report from them:
//   node scripts/discover-rescore.mjs docs/trust/discover-eval.json rows.jsonl
//   rwa eval report rows.jsonl --suite discover --out docs/trust/discover-eval.json --note "<limit>"
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [src, out] = process.argv.slice(2);
if (!src || !out) {
  console.error('usage: node scripts/discover-rescore.mjs <report.json> <rows.jsonl>');
  process.exit(2);
}
const { scoreRow } = await import(path.join(root, 'evals/discover/suite.mjs'));
const rows = JSON.parse(fs.readFileSync(src, 'utf8')).rows;
let changed = 0;
const lines = rows.map((r) => {
  const n = scoreRow(r.discover, r.checks.find((c) => c.name === 'wrote-discovery').pass);
  if (n.score !== r.score) {
    changed++;
    console.log(`${r.arm.padEnd(9)} ${r.task.padEnd(22)} run ${r.run}: ${r.score} -> ${n.score}`);
  }
  return JSON.stringify({ ...r, score: n.score, metrics: n.metrics, checks: n.checks });
});
fs.writeFileSync(out, `${lines.join('\n')}\n`);
console.log(`${changed} of ${rows.length} rows changed`);
