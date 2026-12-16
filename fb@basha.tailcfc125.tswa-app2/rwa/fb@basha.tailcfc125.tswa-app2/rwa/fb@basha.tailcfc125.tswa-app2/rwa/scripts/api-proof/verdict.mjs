#!/usr/bin/env node
// Gate for a hosted API proof run. Usage: verdict.mjs <report.json> <findings.json> <failOn>
//   any    the report's own verdict must be "pass" (every item passes; waived findings are listed, not counted)
//   medium no high and no medium finding   |  high  no high finding   |  none  never fails
// Exit 0 ok, 2 the run is worse than failOn, 1 unreadable input.
import fs from 'node:fs';

const [reportPath, findingsPath, failOn = 'any'] = process.argv.slice(2);
let report;
let findings;
try {
  report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  findings = JSON.parse(fs.readFileSync(findingsPath, 'utf8'));
} catch (e) {
  console.error(`cannot read the run output: ${e.message}`);
  process.exit(1);
}
const s = report.summary;
const t = findings.totals?.findings ?? {};
const line = `${s.pass}/${s.total} items pass (candidate ${s.candidate}, close ${s.close}, fail ${s.fail}); findings high ${t.high ?? 0} medium ${t.medium ?? 0} low ${t.low ?? 0}; waived ${findings.totals?.waived ?? 0}; noise ${findings.totals?.noise ?? 0}; verdict ${s.verdict}`;
const bad =
  failOn === 'none'
    ? false
    : failOn === 'high'
      ? (t.high ?? 0) > 0
      : failOn === 'medium'
        ? (t.high ?? 0) + (t.medium ?? 0) > 0
        : s.verdict !== 'pass';
console.log(`${bad ? 'NOT OK' : 'OK'} (failOn ${failOn}): ${line}`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n**${bad ? 'Not ok' : 'Ok'} (failOn ${failOn})**: ${line}\n`);
process.exit(bad ? 2 : 0);
