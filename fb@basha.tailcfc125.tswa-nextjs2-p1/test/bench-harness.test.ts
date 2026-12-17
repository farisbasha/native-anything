import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { buildLeaderboard } from '../src/modes/bench/leaderboard.js';
import { benchDir } from '../src/modes/bench/task.js';

const repo = path.resolve(import.meta.dirname, '../..');
const cli = path.join(repo, 'dist/src/cli.js');
const tmp: string[] = [];
after(() => {
  for (const d of tmp) fs.rmSync(d, { recursive: true, force: true });
});

/** A bench folder whose one task reads its inputs from local git repositories (no network). */
function localBench(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-bench-h-'));
  tmp.push(dir);
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 't',
    GIT_AUTHOR_EMAIL: 't@x',
    GIT_COMMITTER_NAME: 't',
    GIT_COMMITTER_EMAIL: 't@x',
  };
  const card = JSON.parse(
    fs.readFileSync(path.join(benchDir(), 'tasks/realworld-gin-to-express/task.json'), 'utf8'),
  );
  for (const inp of card.inputs) {
    const src = path.join(dir, 'src', inp.into);
    fs.mkdirSync(src, { recursive: true });
    fs.writeFileSync(
      path.join(src, 'go.mod'),
      'module example.com/app\n\nrequire github.com/gin-gonic/gin v1.9.0\n',
    );
    execFileSync('git', ['init', '-q'], { cwd: src, env });
    execFileSync('git', ['add', '-A'], { cwd: src, env });
    execFileSync('git', ['commit', '-q', '-m', 'x'], { cwd: src, env });
    inp.repo = src;
    inp.commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: src, encoding: 'utf8' }).trim();
  }
  fs.mkdirSync(path.join(dir, 'tasks', card.id), { recursive: true });
  fs.writeFileSync(path.join(dir, 'tasks', card.id, 'task.json'), JSON.stringify(card, null, 2));
  fs.cpSync(path.join(benchDir(), card.reference.rig), path.join(dir, card.reference.rig), {
    recursive: true,
  });
  return dir;
}

const kit = (bench: string, ...extra: string[]) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-kit-'));
  tmp.push(out);
  const r = spawnSync(
    process.execPath,
    [cli, 'bench', 'kit', 'realworld-gin-to-express', '--bench', bench, '--out', out, ...extra],
    {
      encoding: 'utf8',
    },
  );
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return out;
};

describe('bench: the harness tie-in', () => {
  it('kit --harness adds the kernel agent files and a started migration; without it the kit is unchanged', () => {
    const bench = localBench();
    const plain = kit(bench);
    const withH = kit(bench, '--harness');
    for (const f of ['AGENTS.md', 'CLAUDE.md', '.rewrite-anything/journal.jsonl'])
      assert.equal(fs.existsSync(path.join(plain, f)), false, `${f} in the plain kit`);
    assert.doesNotMatch(fs.readFileSync(path.join(plain, 'TASK.md'), 'utf8'), /## Harness/);
    assert.match(fs.readFileSync(path.join(withH, 'AGENTS.md'), 'utf8'), /K1 Run `rwa next`/);
    assert.ok(fs.existsSync(path.join(withH, '.rewrite-anything/journal.jsonl')));
    const task = fs.readFileSync(path.join(withH, 'TASK.md'), 'utf8');
    assert.match(task, /## Harness/);
    assert.match(task, /"harness": "rewrite-anything harness /);
    const next = spawnSync(process.execPath, [cli, 'next', '--json'], { cwd: withH, encoding: 'utf8' });
    assert.equal(JSON.parse(next.stdout).phase, 'discover');
  });

  it('every leaderboard row carries the harness the agent ran in', () => {
    const lb = buildLeaderboard(benchDir(), path.join(benchDir(), 'results'), 'T');
    const rows = lb.tasks.flatMap((t) => t.entries);
    assert.ok(rows.length > 0);
    for (const e of rows) assert.equal(typeof e.harness, 'string', `${e.agent.name}`);
  });
});
