import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { repo, tmpRoot } from './helpers/pack.js';

const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const meta = path.join(repo, 'scripts/api-proof/meta.mjs');
const node = (...a: string[]) => spawnSync(process.execPath, [meta, ...a], { encoding: 'utf8' });

describe('api-proof meta.mjs', () => {
  it('trees: prints the port commit and the git tree of each port folder, using git only', () => {
    const r = path.join(tmp, 'portsrc');
    fs.mkdirSync(path.join(r, 'examples/api-x/port'), { recursive: true });
    fs.writeFileSync(path.join(r, 'examples/api-x/port/index.js'), 'console.log(1)');
    const git = (...a: string[]) => spawnSync('git', ['-C', r, ...a], { encoding: 'utf8' });
    git('init', '-q');
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'x');
    const out = node('trees', r, JSON.stringify([{ id: 'x-to-y', dir: 'examples/api-x', portDir: 'port' }]));
    assert.equal(out.status, 0, out.stderr);
    const j = JSON.parse(out.stdout);
    assert.equal(j[0].id, 'x-to-y');
    assert.match(j[0].portSha, /^[0-9a-f]{40}$/);
    assert.equal(j[0].portTree, git('rev-parse', 'HEAD:examples/api-x/port').stdout.trim());
  });

  it('write: records the pack, kind, judge commit, port tree and declared stack labels', () => {
    const dir = path.join(repo, 'examples/api-express-to-fastify');
    const out = path.join(tmp, 'out');
    const r = node(
      'write',
      '--proof',
      dir,
      '--out',
      out,
      '--kind',
      'repro',
      '--judge-sha',
      'a'.repeat(40),
      '--port-tree',
      'b'.repeat(40),
      '--pr',
      '42',
    );
    assert.equal(r.status, 0, r.stderr);
    const m = JSON.parse(fs.readFileSync(path.join(out, 'proof-meta.json'), 'utf8'));
    assert.equal(m.pack, 'express-to-fastify');
    assert.equal(m.kind, 'repro');
    assert.equal(m.pr, 42);
    assert.ok(m.stack.some((s: { id: string }) => s.id === 'fastify'));
  });

  it("write: records the application of a proof that is not the pack's first (proof.json `app`)", () => {
    const dir = path.join(tmp, 'second');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'proof.json'),
      JSON.stringify({ schema: 0, id: 'x-to-y-second', pack: 'x-to-y', app: 'second' }),
    );
    const out = path.join(tmp, 'out-second');
    const r = node('write', '--proof', dir, '--out', out, '--kind', 'prove', '--judge-sha', 'a'.repeat(40));
    assert.equal(r.status, 0, r.stderr);
    const m = JSON.parse(fs.readFileSync(path.join(out, 'proof-meta.json'), 'utf8'));
    assert.equal(m.pack, 'x-to-y');
    assert.equal(m.app, 'second');
  });

  it('write: refuses a missing required flag', () => {
    assert.notEqual(node('write', '--proof', repo).status, 0);
  });
});
