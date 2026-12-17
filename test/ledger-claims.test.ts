import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { writeEntry } from './helpers/ledger.js';

// A change in the proof ledger must not turn unrelated pull requests red, and must not let a pull request that makes or touches
// a claim through (docs/ci.md#when-the-ledger-moves). Runs the real scripts/check-proofs.mjs in a small repository whose
// README and posters call a pack verified while the ledger says its last proof failed.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PACK = 'vue-to-react';
const OTHER = 'express-to-hono';
const table = (...ids: string[]) =>
  [
    '<!-- readme:packs:start -->',
    ...ids.map((i) => `| [${i}](packs/${i}) |`),
    '<!-- readme:packs:end -->',
  ].join('\n');

describe('check-proofs --pr', () => {
  let dir: string;
  let ledger: string;
  const git = (...a: string[]) =>
    execFileSync(
      'git',
      ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a],
      {
        cwd: dir,
        encoding: 'utf8',
      },
    );
  const put = (f: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), text);
  };
  const run = (...args: string[]) => {
    const r = spawnSync(process.execPath, ['scripts/check-proofs.mjs', ...args], {
      cwd: dir,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, RWA_LEDGER: ledger },
    });
    return { status: r.status, out: r.stdout + r.stderr };
  };
  /** A pull request on `main` with this change, checked out the way CI does: GitHub's merge commit. */
  const pull = (change: () => void) => {
    git('checkout', '-q', '-B', 'pr', 'main');
    change();
    git('add', '-A');
    git('commit', '-q', '-m', 'change');
    git('checkout', '-q', '-B', 'merge', 'main');
    git('merge', '-q', '--no-ff', '-m', 'merge', 'pr');
  };

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-claims-'));
    ledger = path.join(dir, 'ledger');
    fs.mkdirSync(path.join(dir, 'scripts'));
    for (const f of fs.readdirSync(path.join(root, 'scripts')).filter((n) => n.endsWith('.mjs')))
      fs.copyFileSync(path.join(root, 'scripts', f), path.join(dir, 'scripts', f));
    for (const l of ['dist', 'node_modules']) fs.symlinkSync(path.join(root, l), path.join(dir, l));
    for (const id of [PACK, OTHER]) {
      const m = fs.readFileSync(path.join(root, 'packs', id, 'pack.yaml'), 'utf8');
      put(`packs/${id}/pack.yaml`, m.replace(/^proof:\n(?:[ \t]+.*\n)*/m, ''));
      put(`brand/posters/packs/pack-${id}-light.png`, '');
    }
    put('.gitignore', 'dist\nnode_modules\nledger\n');
    put('README.md', `# x\n\n${table(PACK)}\n`);
    put('brand/posters/pack-status.json', JSON.stringify({ verified: [PACK] }));
    git('init', '-q', '-b', 'main');
    git('add', '-A');
    git('commit', '-q', '-m', 'base');
    writeEntry(ledger, {
      pack: PACK,
      runId: '777',
      result: 'error',
      platform: 'web',
      workflow: 'Web proof (hosted)',
    });
  });
  after(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('without --pr (main, ledger-drift.yml) the disagreement fails and names the pack and the run', () => {
    const r = run('--json', path.join(dir, 'ledger', 'out.json'));
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /FAIL vue-to-react: README: .*actions\/runs\/777/);
    assert.match(r.out, /FAIL vue-to-react: poster: /);
    const f = JSON.parse(fs.readFileSync(path.join(dir, 'ledger', 'out.json'), 'utf8')) as { key: string }[];
    assert.deepEqual(f.map((x) => x.key).sort(), [`${PACK}: README`, `${PACK}: poster`]);
    fs.rmSync(path.join(dir, 'ledger', 'out.json'));
  });

  const passes: [string, () => void][] = [
    ['an unrelated file', () => put('docs/x.md', 'x')],
    ['README text outside the pack table', () => put('README.md', `# better title\n\n${table(PACK)}\n`)],
    ['another pack', () => put(`packs/${OTHER}/notes.md`, 'x')],
    ['a mode (src/core never imports src/modes)', () => put('src/modes/web/x.ts', 'x')],
  ];
  for (const [name, change] of passes)
    it(`warns, does not fail: the pull request changes ${name}`, () => {
      pull(change);
      const r = run('--pr');
      assert.equal(r.status, 0, r.out);
      assert.match(r.out, /WARN vue-to-react: README/);
      assert.match(r.out, /::warning title=Proof ledger: vue-to-react::.*actions\/runs\/777/);
    });

  const fails: [string, () => void, RegExp][] = [
    [
      'lists another pack the ledger does not back',
      () => put('README.md', `# x\n\n${table(PACK, OTHER)}\n`),
      /FAIL express-to-hono: README/,
    ],
    [
      'edits the pack table',
      () => put('README.md', `# x\n\n${table(PACK)} \n`.replace('| [', '|  [')),
      /FAIL vue-to-react: README/,
    ],
    ['changes the pack', () => put(`packs/${PACK}/notes.md`, 'x'), /FAIL vue-to-react: README/],
    [
      'changes the poster list',
      () => put('brand/posters/pack-status.json', JSON.stringify({ verified: [PACK, OTHER] })),
      /FAIL vue-to-react: poster/,
    ],
    [
      'renames a file of the pack away',
      () => {
        git('mv', `packs/${PACK}/pack.yaml`, `packs/${PACK}/old.yaml`);
        put(`packs/${PACK}/pack.yaml`, fs.readFileSync(path.join(dir, `packs/${PACK}/old.yaml`), 'utf8'));
      },
      /FAIL vue-to-react: README/,
    ],
    [
      'changes core code the check runs (outside the check scripts)',
      () => put('src/core/schema/x.ts', 'x'),
      /FAIL vue-to-react: README/,
    ],
    ['changes a CLI command', () => put('src/commands/x.ts', 'x'), /FAIL vue-to-react: README/],
    [
      'changes the code of the check',
      () => fs.appendFileSync(path.join(dir, 'scripts/check-proofs.mjs'), '\n// x\n'),
      /FAIL vue-to-react: README/,
    ],
  ];
  for (const [name, change, want] of fails)
    it(`fails: the pull request ${name}`, () => {
      pull(change);
      const r = run('--pr');
      assert.equal(r.status, 1, r.out);
      assert.match(r.out, want);
    });

  it('fails when the base cannot be read (the checkout is not a merge commit)', () => {
    git('checkout', '-q', '-B', 'plain', 'main');
    put('docs/x.md', 'x');
    git('add', '-A');
    git('commit', '-q', '-m', 'plain');
    const r = run('--pr');
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /base of this pull request could not be checked/);
  });

  it('leaves no worktree behind', () => {
    assert.equal(git('worktree', 'list').trim().split('\n').length, 1);
  });
});

const mod = async <T>(f: string) => (await import(path.join(root, 'scripts', f))) as T;

test('a problem of the repository alone fails on every pull request', async () => {
  const { decide } = await mod<{
    decide(f: unknown[], b: unknown, pr: boolean): { blocking: unknown[]; warnings: unknown[] };
  }>('ledger-claims.mjs');
  const f = { key: 'a: repository', pack: 'a', message: 'report invalid' };
  assert.deepEqual(decide([f], { changed: ['x'], keys: new Set([f.key]) }, true), {
    blocking: [f],
    warnings: [],
  });
});

test('one issue: opened, rewritten when the list changes, left alone when it does not, closed when empty', async () => {
  type Action = { type: string; issue?: number; body?: string };
  const { plan } = await mod<{ plan(f: unknown[], open: unknown[]): Action[] }>('ledger-drift-issue.mjs');
  const f = [{ key: 'a-to-b: README', pack: 'a-to-b', message: 'listed. Ledger: failed (https://x/runs/7)' }];
  const [open] = plan(f, []);
  assert.equal(open.type, 'open');
  assert.match(
    open.body ?? '',
    /\*\*a-to-b\*\* \(README\): listed\. Ledger: failed \(https:\/\/x\/runs\/7\)/,
  );
  assert.deepEqual(plan(f, [{ number: 3, body: open.body }]), []);
  assert.deepEqual(
    plan(f, [{ number: 3, body: 'old' }]).map((a) => [a.type, a.issue]),
    [['update', 3]],
  );
  assert.deepEqual(
    plan(f, [
      { number: 3, body: open.body },
      { number: 5, body: '' },
    ]).map((a) => [a.type, a.issue]),
    [['close', 5]],
  );
  assert.deepEqual(
    plan([], [{ number: 3, body: 'x' }]).map((a) => [a.type, a.issue]),
    [['close', 3]],
  );
  assert.deepEqual(plan([], []), []);
});
