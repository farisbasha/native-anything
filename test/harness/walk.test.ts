import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

import { validateArtifact } from '../../src/core/harness/artifacts.js';
import { type FixtureApp, startFixtureApp } from '../api/fixture-app.js';

// A scripted walk through all seven phases with the CLI, on the loopback fixture backends of smoke:mcp. The script
// plays the agent (writes the files rwa next asks for) and, with approvals auto, the person.
const repo = path.resolve(import.meta.dirname, '../../..');
const cli = path.join(repo, 'dist/src/cli.js');
const fixtureApp = path.join(repo, 'dist/test/api/fixture-app.js');

function freePort(): Promise<number> {
  return new Promise((res) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const p = (s.address() as net.AddressInfo).port;
      s.close(() => res(p));
    });
  });
}

// Async on purpose: the fixture apps run in this process, so a blocking spawn would deadlock them.
const rwa = (root: string, ...args: string[]): Promise<{ status: number | null; out: string; err: string }> =>
  new Promise((res) => {
    execFile(
      process.execPath,
      [cli, ...args],
      { cwd: root, encoding: 'utf8', timeout: 120_000, env: { ...process.env, RWA_ACTOR: 'walker' } },
      (e, stdout, stderr) =>
        res({
          status: e ? (typeof e.code === 'number' ? e.code : 1) : 0,
          out: stdout,
          err: stderr + (e && typeof e.code !== 'number' ? String(e) : ''),
        }),
    );
  });
const next = async (root: string) => JSON.parse((await rwa(root, 'next', '--json')).out);

async function project(newApp: FixtureApp, oldApp: FixtureApp): Promise<string> {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-walk-'));
  const w = (rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  const port = await freePort();
  w(
    'old/package.json',
    JSON.stringify(
      { name: 'old', scripts: { start: 'node server.mjs' }, dependencies: { express: '4' } },
      null,
      2,
    ),
  );
  w(
    'old/server.mjs',
    `import { startFixtureApp } from ${JSON.stringify(fixtureApp)};\nawait startFixtureApp({ variant: 'old', port: Number(process.env.PORT ?? ${port}) });\n// app.post('/api/users', register)\n// app.get('/api/profiles/:username', profile)\n`,
  );
  w('new/src/users.ts', 'export const users = 1;\n');
  w('new/src/profiles.ts', 'export const profiles = 1;\n');
  w('new/src/app.ts', 'export const app = 1;\n');
  const reset = 'curl -sf --max-time 10 -X POST "$RWA_BASE_URL/__reset" >/dev/null';
  w(
    'rewrite-anything.api.json',
    JSON.stringify(
      {
        outDir: 'out',
        old: { name: 'old', baseUrl: oldApp.url, reset },
        new: { name: 'new', baseUrl: newApp.url, reset },
        noiseRuns: 1,
        corpus: [
          {
            kind: 'requests',
            requests: [
              {
                id: 'auth/register',
                method: 'POST',
                path: '/api/users',
                json: { user: { username: 'u_{{uid}}', email: 'u_{{uid}}@x.com', password: 'pw' } },
              },
              { id: 'profile/get', method: 'GET', path: '/api/profiles/u_{{uid}}' },
            ],
          },
        ],
        probes: { enabled: false },
        matrix: { enabled: false },
      },
      null,
      2,
    ),
  );
  return root;
}

const discovery = (port: number) => ({
  schema: 'rewrite-anything/discovery@0',
  stacks: [
    {
      dir: 'old',
      status: 'confirmed',
      language: 'JavaScript',
      framework: 'Express',
      frameworkId: 'express',
      kind: 'backend',
      evidence: [{ file: 'old/package.json', quote: '"express": "4"' }],
      run: {
        command: `PORT=${port} node server.mjs`,
        evidence: { file: 'old/package.json', quote: '"start": "node server.mjs"' },
      },
      ports: [port],
      readyPath: '/api/items',
      surface: {
        source: 'agent',
        count: 2,
        routes: [
          { method: 'POST', path: '/api/users', file: 'old/server.mjs', quote: "app.post('/api/users'" },
          {
            method: 'GET',
            path: '/api/profiles/{username}',
            file: 'old/server.mjs',
            quote: "app.get('/api/profiles/:username'",
            params: [{ name: 'username', in: 'path', sample: 'u_1' }],
          },
        ],
      },
    },
  ],
});

const plan = {
  schema: 'rewrite-anything/plan@0',
  mode: 'api',
  original: { dirs: ['old'] },
  port: { dir: 'new' },
  units: [
    {
      id: 'auth',
      kind: 'endpoint-group',
      covers: ['POST /api/users'],
      proof: { items: ['auth/*'] },
      port_paths: ['src/users.ts'],
    },
    {
      id: 'profile',
      kind: 'endpoint-group',
      covers: ['GET /api/profiles/:username'],
      depends_on: ['auth'],
      proof: { items: ['profile/*'] },
      port_paths: ['src/profiles.ts'],
    },
  ],
  shared_paths: ['src/app.ts'],
};

async function walk(
  drift: boolean,
  then?: (root: string) => Promise<void>,
): Promise<{ root: string; phases: string[]; final: Record<string, unknown> }> {
  const oldApp = await startFixtureApp({ variant: 'old' });
  const newApp = await startFixtureApp({ variant: 'new', drift: drift ? { leakEmail: true } : {} });
  const root = await project(newApp, oldApp);
  const phases: string[] = [];
  const see = async () => {
    const n = await next(root);
    assert.deepEqual(validateArtifact(n, { root, file: root }).issues, [], 'rwa next --json is valid next@0');
    if (phases.at(-1) !== n.phase) phases.push(n.phase);
    return n;
  };
  try {
    assert.equal((await rwa(root, 'start', '--approvals', 'auto')).status, 0);
    assert.ok(fs.existsSync(path.join(root, '.rewrite-anything/detect.json')));
    assert.equal((await see()).phase, 'discover');
    const port = await freePort();
    fs.writeFileSync(
      path.join(root, '.rewrite-anything/discovery.json'),
      JSON.stringify(discovery(port), null, 2),
    );
    const v = await rwa(root, 'validate', '.rewrite-anything/discovery.json');
    assert.equal(v.status, 0, v.out + v.err);
    const sc = await rwa(root, 'start', '--check');
    assert.equal(sc.status, 0, sc.out + sc.err);
    assert.equal((await see()).phase, 'plan');
    fs.writeFileSync(path.join(root, '.rewrite-anything/plan.json'), JSON.stringify(plan, null, 2));
    assert.equal((await rwa(root, 'validate', '.rewrite-anything/plan.json')).status, 0);
    assert.equal((await see()).phase, 'plan');
    const ap = await rwa(root, 'approve', 'plan');
    assert.equal(ap.status, 0, ap.err);
    assert.match(ap.out, /not approved by a person/);
    assert.equal((await see()).phase, 'scaffold');
    const lock = await rwa(root, 'judge', 'lock');
    assert.equal(lock.status, 0, lock.out + lock.err);
    for (let i = 0; i < 8; i++) {
      const n = await see();
      if (n.phase === 'signoff' || !n.unit) break;
      const id = n.unit.id as string;
      if (n.phase === 'port') assert.equal((await rwa(root, 'claim', id)).status, 0);
      if (n.phase === 'fix' && n.unit.attempts >= 2) break;
      await rwa(root, 'prove', id);
    }
    const final = await next(root);
    if (then) await then(root);
    return { root, phases, final };
  } finally {
    await oldApp.close();
    await newApp.close();
  }
}

describe('harness walk (control loop)', () => {
  let tmp: string[] = [];
  before(() => {
    tmp = [];
  });
  after(() => {
    for (const r of tmp) fs.rmSync(r, { recursive: true, force: true });
  });

  it('a clean port goes through discover, plan, scaffold, port, prove and reaches signoff', async () => {
    const r = await walk(false);
    tmp.push(r.root);
    assert.deepEqual(r.phases, ['discover', 'plan', 'scaffold', 'port', 'signoff']);
    assert.equal(r.final.phase, 'signoff');
    const st = JSON.parse((await rwa(r.root, 'status', '--json', '--verify')).out);
    assert.equal(st.units.auth.state, 'passed');
    assert.equal(st.units.profile.state, 'passed');
    assert.deepEqual(st.verify, []);
  });

  it('signoff: refuses without COVERAGE.md and with a stale unit, then writes the hand-over', async () => {
    let handover: Record<string, unknown> = {};
    let md = '';
    const r = await walk(false, async (root) => {
      const a = await rwa(root, 'signoff');
      assert.equal(a.status, 1);
      assert.match(a.out, /FAIL G22/);
      fs.writeFileSync(
        path.join(root, '.rewrite-anything/COVERAGE.md'),
        'The proof replays sign-up and profile reads against both servers with the same seed. It does not reach the mail sent on sign-up or rate limits; both were checked by hand.\n',
      );
      const shared = path.join(root, 'new/src/app.ts');
      fs.appendFileSync(shared, '// later change\n');
      const b = await rwa(root, 'signoff');
      assert.equal(b.status, 1);
      assert.match(b.out, /FAIL G18 .*stale/);
      fs.writeFileSync(shared, 'export const app = 1;\n');
      const c = await rwa(root, 'signoff');
      assert.equal(c.status, 0, c.out + c.err);
      for (const g of ['G18', 'G19', 'G20', 'G21', 'G22']) assert.match(c.out, new RegExp(`ok   ${g}`));
      handover = JSON.parse(fs.readFileSync(path.join(root, '.rewrite-anything/handover.json'), 'utf8'));
      md = fs.readFileSync(path.join(root, '.rewrite-anything/HANDOVER.md'), 'utf8');
      assert.deepEqual(validateArtifact(handover, { root, file: root }).issues, []);
      assert.equal((await next(root)).phase, 'done');
    });
    tmp.push(r.root);
    const ho = handover.heldout as { visible: number; held_out: number; gap: number; probes: number };
    assert.ok(ho.probes > 0);
    assert.equal(ho.visible, 1);
    assert.match(md, /Visible score 100%, held-out score [\d.]+%, gap/);
    assert.match(md, /not approved by a person/);
    assert.match(md, /does not reach the mail/);
  });

  it('with one planted drift the walk cannot reach signoff', async () => {
    const r = await walk(true);
    tmp.push(r.root);
    assert.equal(r.final.phase, 'fix');
    assert.equal((r.final.unit as { id: string }).id, 'profile');
    assert.notEqual(r.final.phase, 'signoff');
    assert.ok(!r.phases.includes('signoff'));
  });

  it('a second claim on a unit by someone else exits non-zero', async () => {
    const r = await walk(false);
    tmp.push(r.root);
    const a = spawnSync(process.execPath, [cli, 'claim', 'profile', '--as', 'agent-a'], {
      cwd: r.root,
      encoding: 'utf8',
    });
    const b = spawnSync(process.execPath, [cli, 'claim', 'profile', '--as', 'agent-b'], {
      cwd: r.root,
      encoding: 'utf8',
    });
    assert.equal(a.status, 0, a.stderr);
    assert.equal(b.status, 1);
    assert.match(b.stderr, /already-claimed/);
  });

  it('prove refuses a changed judge config and a changed original', async () => {
    const r = await walk(false);
    tmp.push(r.root);
    const cfg = path.join(r.root, 'rewrite-anything.api.json');
    const c = JSON.parse(fs.readFileSync(cfg, 'utf8'));
    c.waivers = [{ id: 'quiet', reason: 'hide it all' }];
    fs.writeFileSync(cfg, JSON.stringify(c));
    const p = await rwa(r.root, 'prove', 'auth');
    assert.equal(p.status, 1);
    assert.match(p.err, /judge-config-changed/);
    delete c.waivers;
    fs.writeFileSync(cfg, JSON.stringify(c, null, 2));
    fs.appendFileSync(path.join(r.root, 'old/server.mjs'), '// edited\n');
    const q = await rwa(r.root, 'prove', 'auth');
    assert.equal(q.status, 1);
    assert.match(q.err, /original-changed/);
  });

  it('approvals human: rwa approve plan refuses without a terminal', async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-walk-'));
    tmp.push(root);
    await rwa(root, 'start');
    fs.mkdirSync(path.join(root, 'old'));
    fs.writeFileSync(path.join(root, '.rewrite-anything/plan.json'), JSON.stringify(plan));
    await rwa(root, 'validate', '.rewrite-anything/plan.json', '--dir', root);
    const ap = await rwa(root, 'approve', 'plan');
    assert.equal(ap.status, 1);
    assert.match(ap.err, /needs-a-person/);
  });
});
