import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

// ledger-facts.yml regenerates what the ledger backs and opens one pull request. These tests pin what keeps it safe.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f: string) => fs.readFileSync(path.join(root, '.github', 'workflows', f), 'utf8');
const wf = YAML.parse(read('ledger-facts.yml'));

test('it follows the ledger publish and a daily schedule, and never a pull request', () => {
  assert.deepEqual(wf.on.workflow_run.workflows, ['Proof ledger (publish)']);
  assert.ok(wf.on.schedule?.length);
  assert.ok(!('pull_request' in wf.on) && !('pull_request_target' in wf.on));
  assert.equal(wf.permissions && Object.keys(wf.permissions).length, 0, 'no token permissions at the top');
  assert.equal(wf.concurrency['cancel-in-progress'], false);
});

test('actions are pinned to a commit, the code is the default branch, and no run block interpolates an expression', () => {
  const job = wf.jobs.facts;
  for (const s of job.steps) {
    if (s.uses) assert.match(s.uses, /@[0-9a-f]{40}$/, s.uses);
    if (s.run)
      assert.ok(!s.run.includes('${{'), `a run block interpolates an expression: ${s.run.slice(0, 60)}`);
  }
  const checkout = job.steps.find((s: { uses?: string }) => s.uses?.startsWith('actions/checkout'));
  assert.equal(checkout.with.ref, '${{ github.event.repository.default_branch }}');
  assert.equal(checkout.with['persist-credentials'], false);
  assert.deepEqual(Object.keys(job.permissions).sort(), ['actions', 'contents', 'issues', 'pull-requests']);
});

test('it checks before it pushes, writes only its own branch and starts CI there', () => {
  const text = read('ledger-facts.yml');
  assert.ok(text.indexOf('check-proofs.mjs') < text.indexOf('git push'), 'the checks run before the push');
  assert.match(text, /build\.mjs --check/);
  assert.match(text, /BRANCH: bot\/ledger-facts/);
  assert.match(text, /git push --force origin "HEAD:refs\/heads\/\$BRANCH"/);
  assert.doesNotMatch(text, /git push[^\n]*(main|proofs)/);
  assert.match(text, /gh workflow run ci\.yml --ref "\$BRANCH"/);
  assert.ok('workflow_dispatch' in YAML.parse(read('ci.yml')).on, 'ci.yml can be started on the branch');
});

test('the drift issue and its failing step point at the bot pull request', () => {
  assert.match(read('ledger-drift.yml'), /Ledger facts workflow opens one pull request/);
  assert.match(
    fs.readFileSync(path.join(root, 'scripts/ledger-drift-issue.mjs'), 'utf8'),
    /label%3Aledger-facts/,
  );
});

test('it refreshes contradicted showcase reports before the checks, and may change only those report files beside its own', () => {
  const text = read('ledger-facts.yml');
  assert.ok(
    text.indexOf('ledger pull') < text.indexOf('refresh-showcase.mjs --write'),
    'after the ledger is pulled',
  );
  assert.ok(
    text.indexOf('refresh-showcase.mjs --write') < text.indexOf('check-proofs.mjs'),
    'before the checks',
  );
  assert.match(
    text,
    /refresh-showcase\.mjs --write[^\n]*\n\s*node dist\/src\/cli\.js agents sync/,
    'the plugin copies follow',
  );
  const allow = /grep -Ev '([^']+)'/.exec(text)?.[1] ?? '';
  const ok = new RegExp(allow);
  for (const f of [
    'packs/nextjs-api-to-hono/proof/proof-report.v0.json',
    'packs/nextjs-api-to-hono/proof/findings.json',
    'examples/api-express-to-axum/results/report.html',
    'plugins/rewrite-anything/skills/rewrite-anything-nextjs-api-to-hono/proof/proof-report.v0.json',
  ])
    assert.ok(ok.test(f), f);
  for (const f of [
    'packs/nextjs-api-to-hono/pack.yaml',
    'packs/x/proof/DEFECTS.md',
    'src/cli.ts',
    'examples/api-x/port/app.ts',
  ])
    assert.ok(!ok.test(f), f);
});
