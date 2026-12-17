import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { WRITER_EVENTS } from '../src/core/ledger/add.js';

// The pull request workflows use GitHub's recommended split: an unprivileged `pull_request` recorder plus a privileged
// `workflow_run` workflow that runs default-branch code and treats the recorder's artifact as untrusted.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const dir = path.join(root, '.github', 'workflows');
const files = fs.readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
const text = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8');
// biome-ignore lint/suspicious/noExplicitAny: parsed workflow YAML
const parse = (f: string): any => YAML.parse(text(f));
const SPLIT = {
  'label.yml': 'label-record.yml',
  'pr-evidence.yml': 'pr-evidence-record.yml',
  'proof-request.yml': 'proof-request-record.yml',
};

test('no workflow uses pull_request_target (GitHub blocks it on public repositories by default)', () => {
  for (const f of files)
    assert.ok(!text(f).includes('pull_request_target'), `${f} mentions pull_request_target`);
});

test('every workflow_run trigger names a workflow that exists', () => {
  const names = new Set(files.map((f) => parse(f).name));
  for (const f of files) {
    const wr = parse(f).on?.workflow_run;
    if (!wr) continue;
    for (const n of wr.workflows)
      assert.ok(names.has(n), `${f} listens to "${n}", which no workflow is named`);
  }
});

test('each privileged pull request workflow listens to its own recorder', () => {
  for (const [priv, rec] of Object.entries(SPLIT)) {
    assert.deepEqual(parse(priv).on.workflow_run.workflows, [parse(rec).name], priv);
    assert.equal(parse(priv).on.pull_request, undefined, `${priv} must not run on pull_request`);
  }
});

test('recorders have no token permissions, no secrets, and upload only the pull request number', () => {
  for (const rec of Object.values(SPLIT)) {
    const wf = parse(rec);
    assert.deepEqual(Object.keys(wf.on), ['pull_request'], rec);
    assert.deepEqual(wf.permissions, {}, `${rec} must have permissions: {}`);
    assert.doesNotMatch(text(rec), /secrets\./, rec);
    const steps = wf.jobs.record.steps;
    assert.equal(steps.length, 2, rec);
    assert.equal(steps[1].with.path, 'pr/pr-number', rec);
  }
});

test('privileged workflows never put event or artifact values straight into a shell, and gate on a successful pull_request run', () => {
  for (const priv of Object.keys(SPLIT)) {
    const wf = parse(priv);
    for (const [name, job] of Object.entries<Record<string, unknown>>(wf.jobs)) {
      for (const step of (job.steps as { run?: string }[] | undefined) ?? [])
        if (step.run)
          assert.ok(!step.run.includes('${{'), `${priv} ${name}: a run block interpolates an expression`);
    }
    assert.match(text(priv), /github\.event\.workflow_run\.event == 'pull_request'/, priv);
    assert.match(text(priv), /github\.event\.workflow_run\.conclusion == 'success'/, priv);
    assert.doesNotMatch(text(priv), /github\.event\.pull_request\./, `${priv} has no pull_request payload`);
    assert.doesNotMatch(
      text(priv),
      /ref: \$\{\{\s*github\.event\.workflow_run\.head_branch/,
      `${priv} checks out a branch name`,
    );
  }
});

test('proof requests never write the proof ledger', () => {
  assert.ok(!WRITER_EVENTS.has('workflow_run'));
  assert.ok(!WRITER_EVENTS.has('pull_request'));
  const listened: string[] = parse('prove-publish.yml').on.workflow_run.workflows;
  assert.ok(!listened.includes(parse('proof-request.yml').name));
  assert.ok(!listened.includes(parse('proof-request-record.yml').name));
});

const pr = (await import(path.join(root, 'scripts', 'pr-run.mjs'))) as {
  readNumber(d: string): number;
  checkPull(pull: unknown, headSha: string, headRepo: string): string;
  canWrite(a: unknown): boolean;
  shouldConsume(o: { bad: string; labels: string[]; runActor: string; labeller: string }): boolean;
  checkConsent(
    o: { labels: string[]; events: unknown[]; runActor: string; triggeringActor: string },
    canWriteUser: (login: string) => boolean,
  ): { ok: boolean; labeller: string; reason: string };
};

test('the recorded pull request number must be a small file holding digits only', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-run-'));
  const file = path.join(d, 'pr-number');
  assert.throws(() => pr.readNumber(d), /no pr-number/);
  for (const bad of ['0', '-1', '12a', '1; rm -rf /', '$(id)', '12345678901', ''].map((x) => `${x}\n`)) {
    fs.writeFileSync(file, bad);
    assert.throws(() => pr.readNumber(d), /not a pull request number|not a small/, JSON.stringify(bad));
  }
  fs.writeFileSync(file, `${'1'.repeat(40)}\n`);
  assert.throws(() => pr.readNumber(d), /not a small regular file/);
  fs.writeFileSync(file, '225\n');
  assert.equal(pr.readNumber(d), 225);
  fs.rmSync(file);
  fs.writeFileSync(path.join(d, 'target'), '7\n');
  fs.symlinkSync(path.join(d, 'target'), file);
  assert.throws(() => pr.readNumber(d), /not a small regular file/);
  fs.rmSync(d, { recursive: true });
});

test('the pull request must be open and its head must be the recorded commit and repository', () => {
  const sha = 'a'.repeat(40);
  const good = { state: 'open', head: { sha, repo: { full_name: 'x/fork' } }, base: { sha: 'b'.repeat(40) } };
  assert.equal(pr.checkPull(good, sha, 'x/fork'), '');
  assert.match(pr.checkPull({ ...good, state: 'closed' }, sha, 'x/fork'), /not open/);
  assert.match(pr.checkPull(good, 'c'.repeat(40), 'x/fork'), /head is not the commit/);
  assert.match(pr.checkPull(good, sha, 'y/other'), /repository does not match/);
  assert.match(
    pr.checkPull({ ...good, head: { sha, repo: null } }, sha, 'x/fork'),
    /repository does not match/,
  );
  assert.match(pr.checkPull(good, '', 'x/fork'), /no head commit/);
});

test('write, maintain and admin may start a proof; triage and read may not', () => {
  assert.ok(pr.canWrite({ permission: 'admin', role_name: 'admin' }));
  assert.ok(pr.canWrite({ permission: 'write', role_name: 'maintain' }));
  assert.ok(pr.canWrite({ permission: 'write', role_name: 'write' }));
  assert.ok(!pr.canWrite({ permission: 'read', role_name: 'triage' }));
  assert.ok(!pr.canWrite({ permission: 'read', role_name: 'read' }));
  assert.ok(!pr.canWrite({ permission: 'none' }));
  assert.ok(!pr.canWrite(undefined));
});

test('run-proof consent: on the PR now, last added by a writer, who also triggered the recorded event', () => {
  const writers = new Set(['maint', 'admin2']);
  const canWriteUser = (u: string) => writers.has(u);
  const ev = (actor: string, name = 'run-proof', event = 'labeled') => ({
    event,
    label: { name },
    actor: { login: actor },
  });
  const base = { labels: ['run-proof'], events: [ev('maint')], runActor: 'maint', triggeringActor: 'maint' };
  assert.deepEqual(pr.checkConsent(base, canWriteUser), { ok: true, labeller: 'maint', reason: '' });
  assert.match(pr.checkConsent({ ...base, labels: [] }, canWriteUser).reason, /not on the pull request/);
  // the author pushed while the label was on: the recorded event is the author's push, not the label
  assert.match(
    pr.checkConsent({ ...base, runActor: 'author' }, canWriteUser).reason,
    /not started by the label/,
  );
  // a triage member added it last
  const triage = pr.checkConsent(
    { ...base, events: [ev('maint'), ev('maint', 'run-proof', 'unlabeled'), ev('tri')], runActor: 'tri' },
    canWriteUser,
  );
  assert.match(triage.reason, /tri has no write access/);
  // another label added by a maintainer does not count as consent for run-proof
  assert.match(
    pr.checkConsent({ ...base, events: [ev('maint', 'area:api')] }, canWriteUser).reason,
    /nobody is recorded/,
  );
  // a re-run by someone without write access
  assert.match(pr.checkConsent({ ...base, triggeringActor: 'author' }, canWriteUser).reason, /re-run/);
  assert.ok(pr.checkConsent({ ...base, triggeringActor: 'admin2' }, canWriteUser).ok);
});

test('the label is consumed only on a pull request bound to the run, by the run its adding started', () => {
  const o = { bad: '', labels: ['run-proof'], runActor: 'maint', labeller: 'maint' };
  assert.ok(pr.shouldConsume(o));
  assert.ok(
    !pr.shouldConsume({ ...o, bad: 'the pull request head is not the commit this run was recorded for' }),
  );
  assert.ok(!pr.shouldConsume({ ...o, runActor: 'author' }));
  assert.ok(!pr.shouldConsume({ ...o, labels: [] }));
  assert.ok(!pr.shouldConsume({ ...o, labeller: '', runActor: '' }));
});

// Actions cache poisoning: a run in the default branch's context (workflow_run, a reusable workflow it calls, or a manual run on
// main) shares the default branch's cache scope. If such a job checks out another ref (a pull request's judge or port), whatever
// that code installs could be saved into a cache that later trusted runs restore.
// biome-ignore lint/suspicious/noExplicitAny: parsed workflow YAML
type Step = Record<string, any>;
const checkoutOtherRef = (s: Step) =>
  String(s.uses ?? '').startsWith('actions/checkout@') &&
  Boolean(s.with?.repository || (s.with?.ref && !String(s.with.ref).includes('default_branch')));
function exposedJobs(): { file: string; job: string; steps: Step[] }[] {
  const out: { file: string; job: string; steps: Step[] }[] = [];
  for (const f of files) {
    const on = parse(f).on ?? {};
    if (!on.workflow_call && !on.workflow_run && !on.workflow_dispatch) continue;
    for (const [job, def] of Object.entries<{ steps?: Step[] }>(parse(f).jobs ?? {})) {
      const steps = def.steps ?? [];
      if (steps.some(checkoutOtherRef)) out.push({ file: f, job, steps });
    }
  }
  return out;
}

test('jobs that can check out a non-base ref never use a dependency cache or save one', () => {
  const jobs = exposedJobs();
  // the jobs this guard exists for must be seen, so the test cannot pass by matching nothing
  for (const want of [
    ['api-proof.yml', 'judge'],
    ['api-proof.yml', 'build-port'],
    ['web-proof.yml', 'judge'],
    ['web-proof.yml', 'capture-port'],
    ['pr-evidence.yml', 'evidence'],
  ])
    assert.ok(
      jobs.some((j) => j.file === want[0] && j.job === want[1]),
      `${want.join(' ')} is no longer detected as running another ref`,
    );
  for (const { file, job, steps } of jobs)
    for (const s of steps) {
      const uses = String(s.uses ?? '');
      assert.ok(!s.with?.cache, `${file} ${job}: setup-node "cache:" in a job that checks out another ref`);
      assert.ok(
        !/^actions\/cache(@|\/save@)/.test(uses),
        `${file} ${job}: ${uses} saves a cache in a job that checks out another ref`,
      );
    }
});

test('jobs that can check out a non-base ref install with --ignore-scripts', () => {
  for (const { file, job, steps } of exposedJobs())
    for (const s of steps)
      for (const m of String(s.run ?? '').matchAll(/\bnpm (ci|install)\b[^\n&|;]*/g))
        assert.match(
          m[0],
          /--ignore-scripts/,
          `${file} ${job}: "${m[0]}" runs install scripts of another ref`,
        );
});
