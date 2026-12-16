#!/usr/bin/env node
// Gate for a hosted web proof run. Usage: verdict.mjs <parity-report.v0.json> <failOn: any|none>
// any: the report's own verdict must be "pass" (every state passes both comparators). none: never fails (report only).
// Exit 0 ok, 2 worse than failOn, 1 unreadable input.
import fs from 'node:fs';

const [reportPath, failOn = 'any'] = process.argv.slice(2);
let report;
try {
  report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
} catch (e) {
  console.error(`cannot read the report: ${e.message}`);
  process.exit(1);
}
const s = report.summary;
const failing = report.results.filter((r) => r.status !== 'pass').map((r) => r.id);
const line = `${s.pass}/${s.total} states pass both comparators; verdict ${s.verdict}${failing.length ? `; failing: ${failing.slice(0, 12).join(', ')}` : ''}`;
const bad = failOn === 'none' ? false : s.verdict !== 'pass';
console.log(`${bad ? 'NOT OK' : 'OK'} (failOn ${failOn}): ${line}`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n**${bad ? 'Not ok' : 'Ok'} (failOn ${failOn})**: ${line}\n`);
process.exit(bad ? 2 : 0);
