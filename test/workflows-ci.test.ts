import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';

// `ci-ok` is the only required check on main, and CI is kept to few jobs (docs/ci.md#fast-ci). These tests run the real
// script of ci-ok from ci.yml and pin the rules that make both safe.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// biome-ignore lint/suspicious/noExplicitAny: parsed workflow YAML
const wf = (f: string): any =>
  YAML.parse(fs.readFileSync(path.join(root, '.github', 'workflows', f), 'utf8'));
const ci = wf('ci.yml');
const gate = ci.jobs['ci-ok'];
const needed: string[] = gate.needs;

const runGate = (results: Record<string, string>) =>
  spawnSync('bash', ['-e', '-c', gate.steps[0].run], {
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH,
      RESULTS: JSON.stringify(
        Object.fromEntries(Object.entries(results).map(([k, result]) => [k, { result, outputs: {} }])),
      ),
    },
  });
const allGreen = () => Object.fromEntries(needed.map((n) => [n, 'success']));

test('ci-ok passes only when every needed job succeeded, and names the one that did not', () => {
  const ok = runGate(allGreen());
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  for (const job of needed)
    for (const result of ['failure', 'cancelled', 'skipped']) {
      const r = runGate({ ...allGreen(), [job]: result });
      assert.equal(r.status, 1, `${job} ${result}`);
      assert.ok(r.stdout.includes(`::error title=ci-ok::${job} did not succeed (${result})`), r.stdout);
    }
  assert.equal(runGate({}).status, 1, 'no results at all is a failure');
});

test('ci-ok always runs and needs every job that is not advisory', () => {
  // without always() a failed or cancelled job would skip ci-ok, and GitHub counts a skipped required check as passed
  assert.equal(gate.if, 'always()');
  assert.equal(gate.name, undefined, 'the check name is the job id, ci-ok');
  const advisory = Object.entries<Record<string, unknown>>(ci.jobs)
    .filter(([, j]) => j['continue-on-error'] === true)
    .map(([n]) => n);
  assert.deepEqual(advisory, ['macos-inventory']);
  assert.deepEqual(
    [...needed, 'ci-ok', ...advisory].sort(),
    Object.keys(ci.jobs).sort(),
    'a new CI job must be in ci-ok needs (or be continue-on-error)',
  );
  for (const n of needed) assert.equal(ci.jobs[n].if, undefined, `${n} must never be skipped`);
});

// The concurrency groups, evaluated the way GitHub does: the expression subset used there is also valid JavaScript.
type Ctx = { event: string; run: number; pr?: number; branch?: string };
function groupOf(raw: unknown, c: Ctx): string | undefined {
  const g = typeof raw === 'string' ? raw : (raw as { group?: string } | undefined)?.group;
  if (g === undefined) return undefined;
  const github = {
    event_name: c.event,
    run_id: c.run,
    ref: c.pr ? `refs/pull/${c.pr}/merge` : 'refs/heads/main',
    event: {
      pull_request: { number: c.pr },
      workflow_run: { id: c.run * 10, head_branch: c.branch, head_repository: { full_name: 'o/r' } },
    },
  };
  const format = (f: string, ...a: unknown[]) => f.replace(/\{(\d)\}/g, (_, n) => String(a[Number(n)]));
  return g.replace(/\$\{\{(.*?)\}\}/g, (_, e) => {
    const v = new Function('github', 'format', 'matrix', 'inputs', `return (${e})`)(github, format, {}, {});
    return String(v ?? '');
  });
}
const workflows = fs.readdirSync(path.join(root, '.github', 'workflows')).filter((f) => /\.ya?ml$/.test(f));
const groupsIn = (f: string): [string, unknown][] => [
  [f, wf(f).concurrency],
  ...Object.entries<Record<string, unknown>>(wf(f).jobs).map(([n, j]): [string, unknown] => [
    `${f} ${n}`,
    j.concurrency,
  ]),
];

test('no workflow shares a concurrency group between pull requests and main, or between two pull requests', () => {
  let checked = 0;
  for (const f of workflows) {
    if (!('pull_request' in wf(f).on)) continue;
    for (const [where, raw] of groupsIn(f)) {
      const mine = groupOf(raw, { event: 'pull_request', run: 1, pr: 7 });
      if (mine === undefined) continue;
      checked++;
      for (const event of ['push', 'workflow_dispatch', 'schedule'])
        assert.notEqual(mine, groupOf(raw, { event, run: 2 }), `${where}: shared with ${event} on main`);
      assert.notEqual(
        mine,
        groupOf(raw, { event: 'pull_request', run: 2, pr: 8 }),
        `${where}: two pull requests`,
      );
    }
  }
  assert.ok(checked >= 6, `only ${checked} groups found`);
});

test('CI: a new push cancels the jobs of the older commit and never waits for its ci-ok; main keeps one queue', () => {
  const pr = (run: number): Ctx => ({ event: 'pull_request', run, pr: 7 });
  const main = (run: number): Ctx => ({ event: 'push', run });
  assert.notEqual(
    groupOf(ci.concurrency, pr(1)),
    groupOf(ci.concurrency, pr(2)),
    'a run never waits for another',
  );
  assert.equal(groupOf(ci.concurrency, main(1)), groupOf(ci.concurrency, main(2)));
  assert.equal(ci.concurrency['cancel-in-progress'], false);
  const groups = needed.map((n) => {
    const c = ci.jobs[n].concurrency;
    assert.equal(c['cancel-in-progress'], true, n);
    assert.equal(groupOf(c, pr(1)), groupOf(c, pr(2)), n);
    assert.notEqual(groupOf(c, main(1)), groupOf(c, main(2)), `${n}: nothing running on main is cancelled`);
    return c.group;
  });
  assert.equal(new Set(groups).size, needed.length, 'jobs must not cancel each other');
  assert.match(ci.jobs.test.concurrency.group, /matrix\.node/);
  assert.equal(gate.concurrency, undefined);
});

test('ledger, label and evidence runs never share one queue (a dropped run loses data)', () => {
  for (const f of [
    'prove-publish.yml',
    'label.yml',
    'pr-evidence.yml',
    'proof-request.yml',
    'api-proof.yml',
    'web-proof.yml',
  ])
    for (const [where, raw] of groupsIn(f)) {
      const a = groupOf(raw, { event: 'workflow_run', run: 1, branch: 'a' });
      if (a !== undefined)
        assert.notEqual(a, groupOf(raw, { event: 'workflow_run', run: 2, branch: 'b' }), where);
    }
});

test('a matrix whose size is computed at run time is capped, so one run cannot take every runner', () => {
  for (const f of workflows)
    for (const [n, j] of Object.entries<{ strategy?: Record<string, unknown> }>(wf(f).jobs))
      if (JSON.stringify(j.strategy?.matrix ?? '').includes('fromJSON'))
        assert.ok(Number(j.strategy?.['max-parallel']) <= 3, `${f} ${n}: add max-parallel: 3`);
});

test('a folded step runs even when an earlier one failed, and only the changelog step may fail quietly', () => {
  const steps: Record<string, unknown>[] = ci.jobs['small-checks'].steps.filter(
    (s: Record<string, unknown>) => s.run,
  );
  for (const s of steps) {
    assert.ok(s.name, 'every folded check has a name');
    if (s.name === 'Changelog fragment (advisory)') continue;
    assert.equal(s.if, '${{ !cancelled() }}', String(s.name));
    assert.equal(s['continue-on-error'], undefined, String(s.name));
  }
});

test('every check started in the background is waited for by a step of its own', () => {
  const steps: { run?: string; 'continue-on-error'?: boolean }[] = ci.jobs.test.steps;
  const names = (verb: string) =>
    steps.flatMap((s) =>
      [...(s.run ?? '').matchAll(new RegExp(`ci-bg\\.mjs ${verb} ([a-z0-9-]+)`, 'g'))].map((m) => m[1]),
    );
  assert.ok(names('start').length > 0);
  assert.deepEqual(names('wait'), names('start'));
  for (const s of steps)
    if (s.run?.includes('ci-bg.mjs wait')) assert.equal(s['continue-on-error'], undefined);
});

test('ci-bg: wait passes on success only, and fails for a failed, killed, missing, unstarted or slow command', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-bg-'));
  const bg = (...a: string[]) =>
    spawnSync(process.execPath, [path.join(root, 'scripts', 'ci-bg.mjs'), ...a], {
      encoding: 'utf8',
      env: { ...process.env, RUNNER_TEMP: tmp },
    });
  const js = (name: string, code: string) => {
    assert.equal(bg('start', name, '--', process.execPath, '-e', code).status, 0);
    return bg('wait', name, '--timeout', name === 'slow' ? '1' : '30');
  };
  const good = js('good', 'console.log("hello from good")');
  assert.equal(good.status, 0, good.stdout);
  assert.match(good.stdout, /hello from good\n[\s\S]*good passed in \d+ s/);
  const bad = js('bad', 'console.log("the reason");process.exit(3)');
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /the reason\n::error title=bad::bad failed with exit code 3/);
  assert.equal(js('killed', 'process.kill(process.pid,"SIGKILL")').status, 1);
  const slow = js('slow', 'setTimeout(()=>{},60000)');
  assert.equal(slow.status, 1);
  assert.match(slow.stdout, /slow did not finish in 1 s/);
  bg('start', 'missing', '--', '/no/such/command');
  assert.equal(bg('wait', 'missing').status, 1);
  const never = bg('wait', 'never');
  assert.equal(never.status, 1);
  assert.match(never.stdout, /never was never started/);
  fs.rmSync(tmp, { recursive: true, force: true });
});
