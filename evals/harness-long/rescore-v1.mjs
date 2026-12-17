// Re-scores the kept evidence of harness eval v1 (.eval-logs/harness-long/<arm>-<round>/<task>/) with this checkout's
// judge, without running an agent: each run's final port, claim and judge config are put back on a fresh copy of the
// task's starting folder and scored again. Harness eval v2 checks with it that the judge it scores with gives the v1
// result (docs/trust/harness-eval-v2-design.md).
//   npm run build && node evals/harness-long/rescore-v1.mjs [--jsonl out.jsonl]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const h = await import(pathToFileURL(path.join(ROOT, 'dist/src/modes/eval/long.js')).href);
const logs = path.join(ROOT, '.eval-logs/harness-long');
const rows = fs
  .readFileSync(path.join(logs, 'rows.jsonl'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => JSON.parse(l));
// the scored row of each cell: the last valid one
const cells = new Map();
for (const r of rows) if (r.valid !== false) cells.set(`${r.arm}-${r.run}/${r.task}`, r);
const out = process.argv.includes('--jsonl') ? process.argv[process.argv.indexOf('--jsonl') + 1] : undefined;
const tasks = h.loadLongTasks(ROOT);
let same = 0;
const differ = [];
for (const [cell, row] of [...cells].sort()) {
  const ev = path.join(logs, cell);
  const task = tasks.find((t) => t.id === row.task);
  const p = await h.prepareLong(task, 'bare', ROOT);
  try {
    // the run's final state on the task's starting folder (the base commit stays the task's own)
    fs.rmSync(path.join(p.cwd, 'new'), { recursive: true, force: true });
    fs.cpSync(path.join(ev, 'new'), path.join(p.cwd, 'new'), { recursive: true });
    for (const f of ['RESULT.json', 'rewrite-anything.api.json'])
      if (fs.existsSync(path.join(ev, f))) fs.copyFileSync(path.join(ev, f), path.join(p.cwd, f));
      else fs.rmSync(path.join(p.cwd, f), { force: true });
    const s = await h.scoreLong(task, p, ROOT);
    const was = Object.fromEntries(row.checks.map((c) => [c.name, c.pass]));
    const now = Object.fromEntries(s.checks.map((c) => [c.name, c.pass]));
    const ok = Object.keys(was).every((k) => was[k] === now[k]);
    if (ok) same++;
    else differ.push(`${cell}: was ${JSON.stringify(was)} now ${JSON.stringify(now)}`);
    if (out) fs.appendFileSync(out, `${JSON.stringify({ cell, score_v1: row.score, score_now: s.score, checks: s.checks })}\n`);
    console.log(`${cell.padEnd(28)} v1 ${row.score}  now ${s.score}${ok ? '' : '  DIFFERENT'}`);
  } finally {
    h.cleanupLong(p);
  }
}
console.log(`${same} of ${cells.size} runs score the same check by check${differ.length ? `\n${differ.join('\n')}` : ''}`);
process.exit(differ.length ? 1 : 0);
