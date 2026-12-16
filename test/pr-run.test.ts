import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Fork pull requests: head.repo.full_name differs from the repository the workflows run in. These tests feed the scripts the
// payloads GitHub sends for a fork and check that every decision still holds (and that nothing from the fork is trusted).
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const script = path.join(root, 'scripts', 'pr-run.mjs');
type PrRun = {
  checkPull(pull: unknown, headSha: string, headRepo: string): string;
  checkConsent(
    i: { labels: string[]; events: unknown[]; runActor: string; triggeringActor: string },
    canWriteUser: (login: string) => boolean,
  ): { ok: boolean; labeller: string; reason: string };
  shouldConsume(i: { bad: string; labels: string[]; runActor: string; labeller: string }): boolean;
};
const mod = (await import(script)) as PrRun;

const BASE_REPO = 'farisbasha/rewrite-anything';
const FORK = 'outsider/rewrite-anything';
const HEAD = 'a'.repeat(40);
const BASE = 'b'.repeat(40);
const forkPull = (over: Record<string, unknown> = {}) => ({
  state: 'open',
  number: 7,
  head: { sha: HEAD, repo: { full_name: FORK } },
  base: { sha: BASE, repo: { full_name: BASE_REPO } },
  labels: [],
  ...over,
});

test('a fork pull request is bound to the run when the head commit and the fork both match', () => {
  assert.equal(mod.checkPull(forkPull(), HEAD, FORK), '');
  assert.equal(mod.checkPull(forkPull(), HEAD, FORK.toUpperCase()), '', 'GitHub names are case-insensitive');
});

test('a recorded number that points at a different fork, repository, commit or a closed pull request is refused', () => {
  assert.match(mod.checkPull(forkPull(), HEAD, 'someone-else/rewrite-anything'), /repository does not match/);
  assert.match(
    mod.checkPull(forkPull(), HEAD, BASE_REPO),
    /repository does not match/,
    'a same-repo run cannot claim a fork PR',
  );
  assert.match(
    mod.checkPull(forkPull({ head: { sha: HEAD, repo: null } }), HEAD, FORK),
    /repository does not match/,
    'deleted fork',
  );
  assert.match(mod.checkPull(forkPull(), 'c'.repeat(40), FORK), /newer commits/);
  assert.match(mod.checkPull(forkPull({ state: 'closed' }), HEAD, FORK), /not open/);
  assert.match(mod.checkPull(forkPull(), '', FORK), /no head commit/);
  assert.match(mod.checkPull(forkPull(), HEAD, ''), /does not match/);
  assert.match(mod.checkPull(forkPull({ base: {} }), HEAD, FORK), /no base commit/);
  assert.match(mod.checkPull(null, HEAD, FORK), /no such pull request/);
});

test('a PR from the same repository (a branch) is bound too', () => {
  const same = forkPull({ head: { sha: HEAD, repo: { full_name: BASE_REPO } } });
  assert.equal(mod.checkPull(same, HEAD, BASE_REPO), '');
});

const labelEvent = (login: string, label = 'run-proof') => ({
  event: 'labeled',
  label: { name: label },
  actor: { login },
});
const maintainers = new Set(['maint']);
const canWriteUser = (l: string) => maintainers.has(l);

test('consent on a fork pull request: the maintainer adds the label, the author (no write access) cannot', () => {
  const ok = mod.checkConsent(
    { labels: ['run-proof'], events: [labelEvent('maint')], runActor: 'maint', triggeringActor: 'maint' },
    canWriteUser,
  );
  assert.deepEqual(ok, { ok: true, labeller: 'maint', reason: '' });
  // the fork author adds nothing (they cannot label), but if the events say so the answer is still no
  const author = mod.checkConsent(
    {
      labels: ['run-proof'],
      events: [labelEvent('outsider')],
      runActor: 'outsider',
      triggeringActor: 'outsider',
    },
    canWriteUser,
  );
  assert.equal(author.ok, false);
  assert.match(author.reason, /no write access/);
});

test('a fork author pushing after the label rides on nothing: the run actor is the author, not the labeller', () => {
  const r = mod.checkConsent(
    {
      labels: ['run-proof'],
      events: [labelEvent('maint')],
      runActor: 'outsider',
      triggeringActor: 'outsider',
    },
    canWriteUser,
  );
  assert.equal(r.ok, false);
  assert.match(r.reason, /not started by the label/);
});

test('a re-run by someone without write access (a fork author re-running) is refused; by a maintainer it works', () => {
  const base = { labels: ['run-proof'], events: [labelEvent('maint')], runActor: 'maint' };
  assert.equal(mod.checkConsent({ ...base, triggeringActor: 'outsider' }, canWriteUser).ok, false);
  assert.equal(mod.checkConsent({ ...base, triggeringActor: 'maint' }, canWriteUser).ok, true);
});

test('the label missing, another label, or nobody recorded', () => {
  assert.match(
    mod.checkConsent({ labels: [], events: [], runActor: 'm', triggeringActor: 'm' }, canWriteUser).reason,
    /not on the pull request/,
  );
  assert.match(
    mod.checkConsent(
      {
        labels: ['run-proof'],
        events: [labelEvent('maint', 'other')],
        runActor: 'maint',
        triggeringActor: 'maint',
      },
      canWriteUser,
    ).reason,
    /nobody is recorded/,
  );
});

test('the label is consumed only for a bound pull request and the labelling run', () => {
  const i = { bad: '', labels: ['run-proof'], runActor: 'maint', labeller: 'maint' };
  assert.equal(mod.shouldConsume(i), true);
  assert.equal(
    mod.shouldConsume({ ...i, bad: 'the pull request head repository does not match the run' }),
    false,
    'a doctored number never touches another PR',
  );
  assert.equal(mod.shouldConsume({ ...i, runActor: 'outsider' }), false);
  assert.equal(mod.shouldConsume({ ...i, labels: [] }), false);
});

// End to end with a fake `gh`: the script talks to the API only through `gh api`, so a fixture table plays GitHub.
function runScript(
  mode: 'pr' | 'consent',
  opts: { number: string; api: Record<string, unknown>; env: Record<string, string> },
) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-prrun-'));
  try {
    const art = path.join(tmp, 'pr');
    fs.mkdirSync(art);
    if (opts.number) fs.writeFileSync(path.join(art, 'pr-number'), `${opts.number}\n`);
    const bin = path.join(tmp, 'bin');
    fs.mkdirSync(bin);
    const calls = path.join(tmp, 'calls.log');
    fs.writeFileSync(path.join(tmp, 'api.json'), JSON.stringify(opts.api));
    fs.writeFileSync(
      path.join(bin, 'gh'),
      `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(calls)}, args.join(' ') + '\\n');
const table = JSON.parse(fs.readFileSync(${JSON.stringify(path.join(tmp, 'api.json'))}, 'utf8'));
const key = args.filter((a) => !a.startsWith('-') && a !== 'api' && a !== 'DELETE' && a !== 'POST' && a !== '--slurp').find((a) => a in table);
if ((args[0] === 'api' && args.includes('-X')) || args[0] === 'pr') process.exit(0);
if (key === undefined) { console.error('fake gh: no fixture for ' + args.join(' ')); process.exit(1); }
process.stdout.write(JSON.stringify(table[key]));
`,
      { mode: 0o755 },
    );
    const r = spawnSync('node', [script, mode, art], {
      encoding: 'utf8',
      env: { PATH: `${bin}${path.delimiter}${process.env.PATH}`, GITHUB_REPOSITORY: BASE_REPO, ...opts.env },
    });
    const log = fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8') : '';
    return { out: r.stdout, err: r.stderr, status: r.status, log };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

const parsed = (out: string) =>
  Object.fromEntries(
    out
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((l) => l.split(/=(.*)/s).slice(0, 2)),
  );

test('pr mode on a fork pull request prints the base and head the later jobs use', () => {
  const r = runScript('pr', {
    number: '7',
    api: { [`repos/${BASE_REPO}/pulls/7`]: forkPull() },
    env: { HEAD_SHA: HEAD, HEAD_REPO: FORK },
  });
  assert.equal(r.status, 0, r.err);
  assert.deepEqual(parsed(r.out), { ok: 'true', number: '7', base: BASE, head: HEAD });
});

test('pr mode: a fork run whose recorded number belongs to another repository head is skipped, nothing is written', () => {
  const r = runScript('pr', {
    number: '7',
    api: { [`repos/${BASE_REPO}/pulls/7`]: forkPull() },
    env: { HEAD_SHA: HEAD, HEAD_REPO: 'attacker/rewrite-anything' },
  });
  assert.equal(r.status, 0);
  assert.deepEqual(parsed(r.out), { ok: 'false' });
  assert.match(r.err, /head repository does not match/);
  assert.doesNotMatch(r.log, /-X/);
});

test('pr mode: no artifact (the recorder did not run, e.g. it still waits for approval) skips cleanly; a garbage number too', () => {
  const none = runScript('pr', { number: '', api: {}, env: { HEAD_SHA: HEAD, HEAD_REPO: FORK } });
  assert.equal(none.status, 0);
  assert.deepEqual(parsed(none.out), { ok: 'false' });
  const junk = runScript('pr', { number: '7; rm -rf', api: {}, env: { HEAD_SHA: HEAD, HEAD_REPO: FORK } });
  assert.deepEqual(parsed(junk.out), { ok: 'false' });
});

const consentApi = (labeller: string, perm: Record<string, string>) => ({
  [`repos/${BASE_REPO}/pulls/7`]: forkPull({ labels: [{ name: 'run-proof' }] }),
  [`repos/${BASE_REPO}/issues/7/events?per_page=100`]: [[labelEvent(labeller)]],
  ...Object.fromEntries(
    Object.entries(perm).map(([u, role]) => [
      `repos/${BASE_REPO}/collaborators/${u}/permission`,
      { role_name: role },
    ]),
  ),
});

test('consent mode on a fork pull request: a maintainer label starts the proof and the label is consumed first', () => {
  const r = runScript('consent', {
    number: '7',
    api: consentApi('maint', { maint: 'write' }),
    env: { HEAD_SHA: HEAD, HEAD_REPO: FORK, RUN_ACTOR: 'maint', TRIGGERING_ACTOR: 'maint' },
  });
  assert.equal(r.status, 0, r.err);
  assert.deepEqual(parsed(r.out), { ok: 'true', number: '7', base: BASE, head: HEAD });
  assert.match(r.log, /-X DELETE repos\/farisbasha\/rewrite-anything\/issues\/7\/labels\/run-proof/);
});

test('consent mode: a label by someone without write access runs nothing, is consumed, and says why', () => {
  const r = runScript('consent', {
    number: '7',
    api: consentApi('outsider', { outsider: 'read' }),
    env: { HEAD_SHA: HEAD, HEAD_REPO: FORK, RUN_ACTOR: 'outsider', TRIGGERING_ACTOR: 'outsider' },
  });
  assert.deepEqual(parsed(r.out), { ok: 'false' });
  assert.match(r.log, /-X DELETE/);
  assert.match(
    r.log,
    /pr comment 7 --repo farisbasha\/rewrite-anything --body Proof request not run: outsider has no write access/,
  );
});

test('consent mode: after a push to the fork the head commit moved, so nothing runs and the label stays untouched', () => {
  const r = runScript('consent', {
    number: '7',
    api: consentApi('maint', { maint: 'admin' }),
    env: { HEAD_SHA: 'd'.repeat(40), HEAD_REPO: FORK, RUN_ACTOR: 'maint', TRIGGERING_ACTOR: 'maint' },
  });
  assert.deepEqual(parsed(r.out), { ok: 'false' });
  assert.match(r.err, /newer commits/);
});
