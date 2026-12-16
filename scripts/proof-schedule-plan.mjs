#!/usr/bin/env node
// Which hosted proof workflows a "Proof schedule" run has to call (docs/proof-freshness.md).
// Usage: proof-schedule-plan.mjs [pair]   prints `api=true|false` and `web=true|false`, one per line (GITHUB_OUTPUT format).
// `all` (the schedule, and the default of a manual run) calls both; an id or folder name calls only the workflow that has such a
// proof, because a pair that does not exist in a workflow's plan would make that workflow fail instead of skip. Nothing matches:
// exit 1, so a mistyped manual run fails loudly instead of doing nothing.
import path from 'node:path';
import { listProofs as listApi } from './api-proof/plan.mjs';
import { listProofs as listWeb } from './web-proof/plan.mjs';

export function planSchedule(root, want = 'all') {
  const api = listApi(root);
  const web = listWeb(root);
  if (want === 'all' || want === '') return { api: api.length > 0, web: web.length > 0 };
  return {
    api: api.some((p) => p.id === want || p.folder === want),
    web: web.some((p) => p.id === want || p.dir === want || p.dir.endsWith(`/${want}`)),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = process.argv[2] || 'all';
  const r = planSchedule(path.resolve(import.meta.dirname, '..'), want);
  if (!r.api && !r.web) {
    console.error(`no proof matches "${want}" (neither an API proof under examples/ nor a web proof under packs/*/examples/)`);
    process.exit(1);
  }
  console.log(`api=${r.api}\nweb=${r.web}`);
}
