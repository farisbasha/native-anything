import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

// The build cache of slow API ports (proof.json `buildCache`, docs/api-proofs.md): build-port restores it, only the
// port-cache job writes it, and port-cache builds nothing but the dispatched commit's own port.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// biome-ignore lint/suspicious/noExplicitAny: parsed workflow YAML
const wf: any = YAML.parse(fs.readFileSync(path.join(root, '.github/workflows/api-proof.yml'), 'utf8'));
// biome-ignore lint/suspicious/noExplicitAny: workflow step
const uses = (job: string) => (wf.jobs[job].steps as any[]).map((s) => String(s.uses ?? ''));

test('the build cache is restored by its exact key only (an older lock file made the build slower than cold)', () => {
  // biome-ignore lint/suspicious/noExplicitAny: workflow step
  for (const job of ['build-port', 'port-cache'])
    for (const st of wf.jobs[job].steps as any[])
      assert.ok(!st.with?.['restore-keys'], `${job}: no restore-keys fallback`);
});

test('build-port only restores the build cache', () => {
  const u = uses('build-port');
  assert.ok(
    u.some((x) => x.startsWith('actions/cache/restore@')),
    'build-port restores the cache',
  );
  assert.ok(!u.some((x) => /^actions\/cache(@|\/save@)/.test(x)), 'build-port never saves a cache');
});

test('port-cache saves only for the dispatched commit, never for another ref or a fresh re-proof', () => {
  const job = wf.jobs['port-cache'];
  for (const want of [
    "inputs.port_ref == ''",
    "inputs.judge_ref == ''",
    "inputs.kind != 'fresh'",
    'default_branch',
    "outputs.cached != '[]'",
  ])
    assert.ok(String(job.if).includes(want), `port-cache runs only when ${want}`);
  // biome-ignore lint/suspicious/noExplicitAny: workflow step
  for (const s of job.steps as any[])
    if (String(s.uses ?? '').startsWith('actions/checkout@'))
      assert.ok(!s.with?.ref && !s.with?.repository, 'port-cache checks out the dispatched commit only');
  assert.ok(uses('port-cache').some((x) => x.startsWith('actions/cache/save@')));
});

test('plan passes buildCache through and check.mjs validates it', () => {
  const plan = spawnSync(process.execPath, [path.join(root, 'scripts/api-proof/plan.mjs'), 'all'], {
    encoding: 'utf8',
  });
  assert.equal(plan.status, 0, plan.stderr);
  const rows: { id: string; dir: string; portDir: string; buildCache: string }[] = JSON.parse(plan.stdout);
  for (const r of rows)
    assert.equal(typeof r.buildCache, 'string', `${r.id}: buildCache is a string ('' = none)`);
  for (const r of rows.filter((x) => x.buildCache))
    assert.ok(fs.existsSync(path.join(root, r.dir, r.portDir, r.buildCache)));
});
