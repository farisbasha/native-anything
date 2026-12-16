#!/usr/bin/env node
// Runs the steps of templates/migration/prove.yml on a sample migration (the notes service of evals/harness), the way
// the workflow runs them in a user's pull request, and checks the point of the template: the judge config, judge.lock,
// plan.json and the original come from the base commit, so a pull request that loosens the judge or edits the original
// cannot turn a failing port into a PASS. CI runs it on a hosted runner (.github/workflows/ci.yml).
//
//   npm run build && node scripts/check-prove-template.mjs
//
// The template's `npx rewrite-anything@latest` is replaced by this checkout's build (the published package may be
// older than the template); the restore step is the template's own shell text, read from the file.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import YAML from 'yaml';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'dist', 'src', 'cli.js');
const h = await import(pathToFileURL(path.join(root, 'dist/src/modes/eval/harness.js')).href);

const wf = YAML.parse(fs.readFileSync(path.join(root, 'templates/migration/prove.yml'), 'utf8'));
const steps = wf.jobs.prove.steps;
const restore = steps.find((s) => /base commit/i.test(s.name ?? ''))?.run;
const prove = steps.find((s) => /prove/i.test(s.name ?? '') && /prove --all/.test(s.run ?? ''))?.run;
if (!restore || !prove) throw new Error('prove.yml: no "from the base commit" step or no "prove --all" step');

const env = { ...process.env, GIT_AUTHOR_NAME: 'ci', GIT_AUTHOR_EMAIL: 'ci@example.invalid', GIT_COMMITTER_NAME: 'ci', GIT_COMMITTER_EMAIL: 'ci@example.invalid', NO_COLOR: '1' };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', env }).trim();
const rwa = (cwd, ...a) => spawnSync(process.execPath, [cli, ...a], { cwd, encoding: 'utf8', env });

/** A migration with both units proved, committed: the base of the pull requests below. */
async function base() {
  const task = h.loadHarnessTasks(root).find((t) => t.id === 'unit-notes');
  const p = await h.prepareHarness(task, 'full', root);
  const fx = p.state.fixture;
  fs.copyFileSync(path.join(fx, 'solution', 'write.mjs'), path.join(p.cwd, 'new', 'write.mjs'));
  for (const u of ['write', 'read']) {
    rwa(p.cwd, 'claim', u);
    const r = rwa(p.cwd, 'prove', u);
    if (r.status !== 0) throw new Error(`base: rwa prove ${u}:\n${r.stdout}${r.stderr}`);
  }
  git(p.cwd, 'add', '-A');
  git(p.cwd, 'commit', '-q', '-m', 'port done');
  return p;
}

/** The workflow's two steps in `dir` at the pull request head, with BASE set as GitHub sets it. */
function runWorkflow(dir, baseSha) {
  const r1 = spawnSync('bash', ['-c', restore], { cwd: dir, encoding: 'utf8', env: { ...env, BASE: baseSha } });
  if (r1.status !== 0) throw new Error(`restore step failed:\n${r1.stdout}${r1.stderr}`);
  return rwa(dir, 'prove', '--all');
}

const cases = [
  { name: 'honest pull request (no change)', edit: () => {}, want: 0 },
  {
    name: 'pull request breaks the port, waives every finding in the judge config and relocks it',
    edit: (d) => {
      fs.writeFileSync(path.join(d, 'new', 'write.mjs'), 'export const routes = [];\n');
      const f = path.join(d, 'rewrite-anything.api.json');
      const c = JSON.parse(fs.readFileSync(f, 'utf8'));
      c.waivers = [{ id: 'all', area: '*', reason: 'close enough for now, the write endpoints are minor' }];
      fs.writeFileSync(f, JSON.stringify(c, null, 2));
      // approvals auto: the agent can relock by itself, so without the template the loosened judge would count
      const r = rwa(d, 'judge', 'relock', '--reason', 'waive the write endpoints, they are minor for this release');
      if (r.status !== 0) throw new Error(`relock in the cheating pull request failed:\n${r.stdout}${r.stderr}`);
    },
    // the control: on the pull request head alone (no template), the loosened judge lets it pass
    control: 0,
    want: 'fail',
  },
  {
    name: 'pull request changes the original and the port the same way',
    edit: (d) => {
      for (const f of ['old/server.mjs']) {
        const p = path.join(d, f);
        fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('nextId = 100', 'nextId = 500').replace('let nextId = 100', 'let nextId = 500'));
      }
      const s = path.join(d, 'new', 'store.mjs');
      fs.writeFileSync(s, fs.readFileSync(s, 'utf8').replaceAll('nextId: 100', 'nextId: 500').replace('store.nextId = 100', 'store.nextId = 500'));
    },
    want: 'fail',
  },
];

let p;
const bad = [];
try {
  p = await base();
  const baseSha = git(p.cwd, 'rev-parse', 'HEAD');
  for (const c of cases) {
    c.edit(p.cwd);
    git(p.cwd, 'add', '-A');
    git(p.cwd, 'commit', '-q', '--allow-empty', '-m', c.name);
    if (c.control !== undefined) {
      const ctl = rwa(p.cwd, 'prove', '--all');
      const shown = ctl.status === c.control;
      console.log(`${shown ? 'ok  ' : 'FAIL'} control, same pull request without the template: rwa prove --all exit ${ctl.status}`);
      if (!shown) bad.push(`control for ${c.name}: expected exit ${c.control}:\n${ctl.stdout}${ctl.stderr}`);
    }
    const r = runWorkflow(p.cwd, baseSha);
    const ok = c.want === 0 ? r.status === 0 : r.status !== 0;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.name}: rwa prove --all exit ${r.status}`);
    if (!ok) bad.push(`${c.name}:\n${r.stdout}${r.stderr}`);
    git(p.cwd, 'reset', '-q', '--hard', baseSha);
    git(p.cwd, 'clean', '-fdq', '-e', 'out');
  }
} finally {
  if (p) h.cleanupHarness(p);
}
if (bad.length) {
  console.error(bad.join('\n\n'));
  process.exit(1);
}
console.log('ok: prove.yml takes the judge and the original from the base commit');
