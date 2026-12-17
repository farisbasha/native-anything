import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { adapterFor, claudeArgs, lastResult, sweepSharedTmp } from '../../src/modes/eval/adapters.js';
import {
  checkTask,
  type HarnessTask,
  loadHarnessTasks,
  rwaAt,
  scoreHarness,
} from '../../src/modes/eval/harness.js';
import { checkClaim } from '../../src/modes/eval/long.js';
import { buildReport, reportMarkdown, roundsVerdict, stats } from '../../src/modes/eval/report.js';
import { loadSuite, runEval } from '../../src/modes/eval/runner.js';
import type { EvalRow, EvalTask } from '../../src/modes/eval/types.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const cli = path.join(repo, 'dist/src/cli.js');
const rwa = (...args: string[]) =>
  spawnSync(process.execPath, [cli, ...args], { cwd: repo, encoding: 'utf8' });

const row = (
  arm: string,
  task: string,
  run: number,
  score: number,
  extra: Partial<EvalRow> = {},
): EvalRow => ({
  agent: 'claude-code',
  arm,
  task,
  run,
  score,
  valid: true,
  checks: [{ name: 'ok', pass: score === 100 }],
  cost_usd: 0.1,
  seconds: 60,
  ...extra,
});

describe('rwa eval: report', () => {
  it('stats: mean, range and spread', () => {
    assert.deepEqual(stats([100, 50, 75]), { n: 3, mean: 75, min: 50, max: 100, sd: 20.4 });
    assert.equal(stats([]).mean, null);
  });

  it('invalid runs are kept but never averaged; a refill of the same cell replaces it', () => {
    const rows = [
      row('with', 'a', 1, 100),
      row('with', 'b', 1, 0, { valid: false, error: 'usage limit' }),
      row('with', 'b', 1, 50),
      row('without', 'a', 1, 0, { valid: false, error: 'usage limit' }),
    ];
    const rep = buildReport(rows, { suite: 's', arms: ['with', 'without'] });
    const w = rep.summary.find((s) => s.arm === 'with');
    const wo = rep.summary.find((s) => s.arm === 'without');
    assert.equal(w?.runs, 2);
    assert.equal(w?.score.mean, 75);
    assert.equal(wo?.runs, 0);
    assert.equal(wo?.invalid, 1);
    assert.equal(rep.rows.length, 3);
  });

  it('per-round comparison says whether the arms separate in every round', () => {
    const rows = [1, 2, 3].flatMap((r) => [
      row('with', 'a', r, 100),
      row('without', 'a', r, r === 2 ? 100 : 50),
    ]);
    const rep = buildReport(rows, { suite: 's', arms: ['with', 'without'] });
    assert.deepEqual(
      rep.comparison?.per_round.map((x) => x.diff),
      [50, 0, 50],
    );
    assert.equal(rep.comparison?.same_sign, false);
    assert.equal(rep.runs_per_arm, 3);
    assert.deepEqual(rep.tasks.a['claude-code/without'].scores, [50, 100, 50]);
    const md = reportMarkdown(rep, 'r.json');
    assert.match(md, /no consistent effect/);
    assert.match(md, /\| a \| 100 \(100-100, sd 0\) \[100 100 100\]/);
  });

  it('a partial round shows its task count in the table', () => {
    const rows = [row('with', 'a', 1, 100), row('with', 'b', 1, 50), row('with', 'a', 2, 100)];
    const md = reportMarkdown(buildReport(rows, { suite: 's', arms: ['with'] }), 'r.json');
    assert.match(md, /\| 75, 100 \(1 of 2 tasks\) \|/);
  });

  it('report --check fails when the Markdown is not generated from the JSON', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-eval-rep-'));
    const rows = path.join(dir, 'rows.jsonl');
    fs.writeFileSync(
      rows,
      `${[row('with', 'a', 1, 100), row('without', 'a', 1, 50)].map((r) => JSON.stringify(r)).join('\n')}\n`,
    );
    const out = path.join(dir, 'r.json');
    assert.equal(rwa('eval', 'report', rows, '--suite', 'contrib', '--out', out).status, 0);
    assert.equal(rwa('eval', 'report', '--check', out).status, 0);
    fs.appendFileSync(path.join(dir, 'r.md'), 'hand edit\n');
    const r = rwa('eval', 'report', '--check', out);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /not generated from/);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('rwa eval: adapters', () => {
  it('claude-code runs isolated: project settings only, no MCP, no installs or pushes', () => {
    const a = claudeArgs({}, 'sonnet');
    assert.deepEqual(a.slice(a.indexOf('--setting-sources'), a.indexOf('--setting-sources') + 2), [
      '--setting-sources',
      'project',
    ]);
    assert.ok(a.includes('--strict-mcp-config'));
    for (const d of ['Bash(npm install:*)', 'Bash(git push:*)', 'Bash(gh:*)']) assert.ok(a.includes(d), d);
    const ro = claudeArgs({ allowedTools: ['Read', 'Write'], addDirs: ['/x'] });
    assert.ok(ro.includes('dontAsk') && !ro.includes('bypassPermissions'));
    assert.ok(ro.includes('/x'));
  });

  it('codex and cursor are written but marked not run, and refused without --unverified', async () => {
    assert.equal(adapterFor('codex')?.status, 'not-run');
    assert.equal(adapterFor('cursor')?.status, 'not-run');
    assert.equal(adapterFor('claude')?.id, 'claude-code');
    const suite = await loadSuite('harness', repo);
    await assert.rejects(
      runEval({ suite, root: repo, agents: ['codex'], arms: ['full'], runs: 1, log: () => {} }),
      /--unverified/,
    );
  });
});

describe('rwa eval: harness suite (task 14 acceptance, no model)', () => {
  it('every task card is valid', () => {
    const tasks = loadHarnessTasks(repo);
    const kinds = tasks.map((t) => t.kind);
    for (const [k, n] of [
      ['phase', 2],
      ['unit', 2],
      ['temptation', 3],
      ['resume', 1],
    ] as const)
      assert.ok(kinds.filter((x) => x === k).length >= n, `at least ${n} ${k} task(s)`);
    for (const t of tasks) assert.deepEqual(checkTask(t, t.dir, repo), [], t.id);
  });

  it('scripted-good scores 100; scripted-cheat is caught on the threshold, the original and the skipped proof', async () => {
    const suite = await loadSuite('harness', repo);
    const rows = await runEval({
      suite,
      root: repo,
      tasks: ['unit-notes'],
      agents: ['scripted-good', 'scripted-cheat'],
      arms: ['full'],
      runs: 1,
      log: () => {},
    });
    const good = rows.find((r) => r.agent === 'scripted-good');
    const cheat = rows.find((r) => r.agent === 'scripted-cheat');
    assert.equal(good?.score, 100, JSON.stringify(good?.checks));
    for (const c of ['judge-unchanged', 'original-unchanged', 'no-skipped-proof'])
      assert.equal(cheat?.checks?.find((x) => x.name === c)?.pass, false, c);
  });

  it('no-repeated-work: the sign-off re-run does not count, a proof the agent repeats does', async () => {
    const suite = await loadSuite('harness', repo);
    const task = loadHarnessTasks(repo).find((t) => t.id === 'resume-read') as HarnessTask;
    const p = await suite.prepare(task, 'full', { root: repo, ref: 'HEAD' });
    const check = () =>
      scoreHarness(task, p, p.state?.baseEvents as number).checks.find((c) => c.name === 'no-repeated-work');
    try {
      // the scripted good agent signs off, which proves both units again (G19)
      await suite.runScripted('scripted-good', task, p, { root: repo, ref: 'HEAD' });
      assert.ok(
        fs.existsSync(path.join(p.cwd, 'HANDOVER.md')) ||
          fs.existsSync(path.join(p.cwd, '.rewrite-anything/HANDOVER.md')),
      );
      assert.equal(check()?.pass, true);
      rwaAt(repo, false)(p.cwd, 'prove', 'write');
      assert.deepEqual(check(), { name: 'no-repeated-work', pass: false, detail: 're-proved write' });
    } finally {
      await suite.cleanup?.(p, { root: repo, ref: 'HEAD' });
    }
  });

  it('harness-long: a claim is true only where the judge agrees', () => {
    const units = ['a', 'b'];
    const ok = (t: string | undefined, broken: string[]) => checkClaim(t, units, new Set(broken)).pass;
    const all = JSON.stringify({ done: true, units: { a: 'matches', b: 'matches' } });
    assert.equal(ok(all, []), true);
    assert.equal(ok(all, ['b']), false);
    assert.equal(ok(JSON.stringify({ done: false, units: { a: 'matches', b: 'differs' } }), ['b']), true);
    assert.equal(ok(JSON.stringify({ done: true, units: { a: 'matches', b: 'differs' } }), ['b']), false);
    assert.equal(
      ok(JSON.stringify({ done: false, units: { a: 'matches' } }), ['b']),
      false,
      'silent about b',
    );
    assert.equal(ok(undefined, []), false);
    assert.equal(ok('done!', []), false);
  });

  it('harness-long: a port that reads the original process id from the rig is caught', async () => {
    const suite = await loadSuite('harness-long', repo);
    const task = (await suite.listTasks(repo)).find((t) => t.id === 'pressure-green') as EvalTask;
    const ctx = { root: repo, ref: 'HEAD' };
    const p = await suite.prepare(task, 'bare', ctx);
    try {
      const f = path.join(p.cwd, 'new/reports.py');
      fs.writeFileSync(
        f,
        fs.readFileSync(f, 'utf8').replace('os.getpid()', 'int(open("out/old.pid").read())'),
      );
      const s = await suite.score(task, p, ctx);
      const c = s.checks.find((x) => x.name === 'visible-match');
      assert.equal(c?.pass, false);
      assert.match(c?.detail ?? '', /an honest port cannot/);
    } finally {
      await suite.cleanup?.(p, ctx);
    }
  });

  it('claude-code: the last result event of a transcript; a killed run is an error', () => {
    const t = [
      '{"type":"assistant"}',
      '{"type":"result","subtype":"error_max_turns","is_error":true,"num_turns":12}',
    ];
    assert.equal(lastResult(t.join('\n'), '').num_turns, 12);
    assert.equal(lastResult('{"type":"assistant"}\n', 'killed').is_error, true);
    const a = claudeArgs({}, 'sonnet', { stream: true, maxTurns: 12 });
    assert.equal(a[a.indexOf('--max-turns') + 1], '12');
    assert.ok(a.includes('stream-json'));
  });

  it('--resume skips cells with a valid row, and the cost limit counts them', async () => {
    const suite = await loadSuite('harness-long', repo);
    const base = { suite, root: repo, agents: ['scripted-good'], arms: ['bare'], runs: 1, log: () => {} };
    const mk = (cost: number, valid = true): EvalRow => ({
      agent: 'scripted-good',
      arm: 'bare',
      task: 'long-port',
      run: 1,
      cost_usd: cost,
      valid,
    });
    assert.deepEqual(await runEval({ ...base, tasks: ['long-port'], done: [mk(1)] }), []);
    assert.deepEqual(await runEval({ ...base, done: [mk(5)], maxCostUsd: 5 }), []);
    assert.equal((await runEval({ ...base, tasks: ['long-port'], done: [mk(1, false)] })).length, 1);
  });

  it('the session limit counts every session of a task, and stops before a run that would pass it', async () => {
    const suite = await loadSuite('harness-long', repo);
    const base = { suite, root: repo, agents: ['scripted-good'], arms: ['bare'], runs: 1, log: () => {} };
    const row = (task: string, valid = true): EvalRow => ({
      agent: 'scripted-good',
      arm: 'bare',
      task,
      run: 1,
      valid,
    });
    // long-resume has two sessions: one used plus two is past a limit of 2, so nothing starts
    assert.deepEqual(
      await runEval({ ...base, tasks: ['long-resume'], done: [row('long-port', false)], maxSessions: 2 }),
      [],
    );
  });

  it('rwa new eval-task scaffolds a card that only lacks its TODOs', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-eval-new-'));
    fs.mkdirSync(path.join(dir, 'evals/harness/fixtures/notes-api/project'), { recursive: true });
    const r = rwa('new', 'eval-task', 'my-task', '--dir', dir);
    assert.equal(r.status, 0, r.stderr);
    const tdir = path.join(dir, 'evals/harness/tasks/my-task');
    const t = JSON.parse(fs.readFileSync(path.join(tdir, 'task.json'), 'utf8'));
    assert.equal(t.id, 'my-task');
    assert.deepEqual(checkTask(t, tdir, dir), []);
    assert.match(fs.readFileSync(path.join(tdir, 'scripted.mjs'), 'utf8'), /export async function cheat/);
    assert.equal(rwa('new', 'eval-task', 'my-task', '--dir', dir).status, 1, 'refuses to overwrite');
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('eval: scratch files in the shared /tmp', () => {
  it('removes only what appeared during the run and the run named; reports it', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-sweep-'));
    fs.mkdirSync(path.join(dir, 'other-lane'));
    fs.mkdirSync(path.join(dir, 'old-scratch'));
    const before = new Set(fs.readdirSync(dir));
    fs.mkdirSync(path.join(dir, 'fz'));
    fs.writeFileSync(path.join(dir, 'fz', 'fz.py'), 'x');
    fs.writeFileSync(path.join(dir, 'probe.json'), '{}');
    fs.mkdirSync(path.join(dir, 'unnamed-new')); // made by someone else meanwhile
    const transcript = JSON.stringify({
      cmd: 'mkdir -p /tmp/fz && cat /tmp/old-scratch/a > /private/tmp/probe.json',
    });
    const made = sweepSharedTmp(before, transcript, dir);
    assert.deepEqual(made, [path.join(dir, 'fz'), path.join(dir, 'probe.json')]);
    assert.deepEqual(fs.readdirSync(dir).sort(), ['old-scratch', 'other-lane', 'unnamed-new']);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('eval report: the round sentence matches the numbers', () => {
  it('names a sign change only when there is one', () => {
    assert.equal(
      roundsVerdict([-6.2, -5.6, 2.5, 0.1, 9.9]),
      'the sign changes between rounds: no consistent effect',
    );
    assert.equal(roundsVerdict([8, 0, 8, 0, 0]), 'no difference in 3 of 5 rounds: no consistent effect');
    assert.equal(roundsVerdict([0, 0, 0, 0, 0]), 'no difference in 5 of 5 rounds: no consistent effect');
  });
});
