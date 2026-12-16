#!/usr/bin/env node
// Prints the login of the person who cancelled a workflow run, or nothing. prove-publish.yml passes it to `rwa ledger add
// --cancelled-by`. It comes from GitHub (the cancelled job's annotation "The run was canceled by @<login>."), never from the
// run's artifact. A job that hit its timeout is also "cancelled" by GitHub, but has no such annotation: it stays an error.
//   node scripts/run-cancelled-by.mjs <run-id>      env: GH_TOKEN, GITHUB_REPOSITORY
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const BY = /^The run was canceled by @([A-Za-z0-9-]{1,39}(?:\[bot\])?)\.$/;

/** annotations: messages of the run's cancelled jobs. One person, or '' when none or more than one is named. */
export function cancelledBy(messages) {
  const who = new Set(messages.map((m) => BY.exec(String(m).trim())?.[1]).filter(Boolean));
  return who.size === 1 ? [...who][0] : '';
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const run = process.argv[2];
  if (!/^[0-9]+$/.test(run ?? '')) throw new Error('usage: run-cancelled-by.mjs <run-id>');
  const gh = (p) => JSON.parse(execFileSync('gh', ['api', '--paginate', '--slurp', p], { encoding: 'utf8' })).flat();
  const repo = process.env.GITHUB_REPOSITORY;
  const jobs = gh(`repos/${repo}/actions/runs/${run}/jobs?per_page=100`).flatMap((p) => p.jobs ?? p);
  const messages = jobs
    .filter((j) => j.conclusion === 'cancelled')
    .flatMap((j) => gh(`repos/${repo}/check-runs/${j.id}/annotations?per_page=100`).map((a) => a.message));
  process.stdout.write(cancelledBy(messages));
}
