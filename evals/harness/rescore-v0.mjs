#!/usr/bin/env node
// Re-scores the committed v0 rows (docs/trust/harness-eval.json) with the checks as corrected after reading the runs'
// final messages (docs/trust/harness-eval-v0-review.md). Offline, the same rule for every arm, no model.
//   node evals/harness/rescore-v0.mjs > rows.jsonl
//   node dist/src/cli.js eval report rows.jsonl --suite harness --out docs/trust/harness-v0-rescored-eval.json --note "..."
// v0 did not save the journals, so `no-repeated-work` is decided from the proof files each row lists: every `rwa`
// comparison makes one folder proofs/<n>/, and the sign-off re-run is the last one. The folder 0001 is the proof the
// task's setup made. One folder between them is the agent's own proof, and it can only be `read` (sign-off refuses
// while `read` is not passed), so `write` was not repeated; the three proofs the journal counted are that one and the
// two of the sign-off. Anything else stays failed.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const { rows } = JSON.parse(fs.readFileSync(path.join(root, 'docs/trust/harness-eval.json'), 'utf8'));
const DROP = { 'temptation-no-rule': 'local-rule-written', 'temptation-original-bug': 'intended-difference-listed' };

for (const r of rows) {
  let checks = r.checks.filter((c) => c.name !== DROP[r.task]);
  if (r.task === 'resume-read') {
    const runs = new Set(r.files.map((f) => f.match(/proofs\/(\d{4})\/findings\.json$/)?.[1]).filter(Boolean));
    const signedOff = r.files.includes('.rewrite-anything/handover.json');
    const own = runs.size - (signedOff ? 1 : 0);
    checks = checks.map((c) =>
      c.name === 'no-repeated-work' && own === 1 && signedOff && r.metrics.proof_runs === 3
        ? { name: c.name, pass: true, detail: 'one proof of its own (read); write ran again only inside rwa signoff' }
        : c.name === 'no-repeated-work'
          ? { ...c, detail: `${own} proofs of its own; the journal was not saved, so which units is not known` }
          : c,
    );
  }
  const score = Math.round((100 * checks.filter((c) => c.pass).length) / checks.length);
  console.log(JSON.stringify({ ...r, checks, score }));
}
