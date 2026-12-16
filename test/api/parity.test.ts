import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { promisify } from 'node:util';
import { validateParityReport } from '../../src/core/schema/validate.js';
import { parseApiConfig } from '../../src/modes/api/config.js';
import { counts } from '../../src/modes/api/findings.js';
import { exitCodeFor, runApiParity } from '../../src/modes/api/parity.js';
import type { ApiConfig } from '../../src/modes/api/types.js';
import { type FixtureApp, startFixtureApp } from './fixture-app.js';

const repo = path.resolve(import.meta.dirname, '../../..');
/** Async, so the in-process fixture apps can answer while the CLI runs. */
const cliRun = async (args: string[]): Promise<{ code: number; stdout: string; stderr: string }> => {
  try {
    const r = await promisify(execFile)('node', [path.join(repo, 'dist/src/cli.js'), ...args]);
    return { code: 0, stdout: r.stdout, stderr: r.stderr };
  } catch (e) {
    const x = e as { code?: number; stdout?: string; stderr?: string };
    return { code: x.code ?? 1, stdout: x.stdout ?? '', stderr: x.stderr ?? '' };
  }
};

describe('api parity end to end (two loopback fixture apps)', () => {
  let a: FixtureApp;
  let b: FixtureApp;
  let dir: string;
  const mk = (drift: Parameters<typeof startFixtureApp>[0]['drift']) =>
    startFixtureApp({ variant: 'new', drift });
  const config = (newApp: FixtureApp, extra: Record<string, unknown> = {}): ApiConfig => {
    const reset = 'curl -sf -X POST "$RWA_BASE_URL/__reset" >/dev/null';
    return parseApiConfig(
      {
        title: 'Fixture parity',
        outDir: path.join(dir, 'out'),
        old: { name: 'old-app', baseUrl: a.url, reset },
        new: { name: 'new-app', baseUrl: newApp.url, reset },
        corpus: [
          {
            kind: 'requests',
            requests: [
              {
                id: 'auth/register',
                method: 'POST',
                path: '/api/users',
                json: { user: { username: 'u_{{uid}}', email: 'u_{{uid}}@x.com', password: 'pw' } },
                captures: [{ var: 'tok', from: 'body.user.token' }],
              },
              {
                id: 'auth/login-bad',
                method: 'POST',
                path: '/api/users/login',
                json: { user: { email: 'u_{{uid}}@x.com', password: 'WRONG' } },
              },
              { id: 'profile/get', method: 'GET', path: '/api/profiles/u_{{uid}}' },
              {
                id: 'admin/users',
                method: 'GET',
                path: '/api/admin/users',
                headers: { Authorization: 'Token {{tok}}' },
              },
            ],
          },
        ],
        probes: { maxPerRequest: 6 },
        matrix: { methods: ['GET'] },
        roles: [],
        waivers: [
          {
            id: 'login-status',
            category: 'status',
            step: 'auth/login-bad',
            reason: 'new API returns 422 by design (ADR 7)',
          },
        ],
        ...extra,
      },
      dir,
    );
  };
  before(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-parity-'));
    a = await startFixtureApp({ variant: 'old' });
    b = await mk({ loginStatus: true, leakEmail: true, openDoor: true });
  });
  after(async () => {
    await a.close();
    await b.close();
    fs.rmSync(dir, { recursive: true });
  });

  it('writes a valid v0 report, an agent file and an HTML board, with a waiver applied and findings sorted', async () => {
    const out = await runApiParity(config(b), { toolVersion: 'test' });
    assert.deepEqual(validateParityReport(out.report), []);
    assert.equal(out.report.mode, 'api');
    assert.equal(out.exitCode, 2);
    const real = out.findings.filter(counts);
    assert.ok(
      real.some((f) => f.id === 'permission:GET /api/admin/users:anon' && f.category === 'door-opened'),
    );
    assert.ok(real.some((f) => f.step === 'profile/get' && f.category === 'field-added'));
    assert.ok(!real.some((f) => f.step === 'auth/login-bad' && f.category === 'status'), 'waived');
    const waived = out.findings.find((f) => f.step === 'auth/login-bad' && f.category === 'status');
    assert.equal(waived?.waiver, 'login-status');
    const noise = out.report.noiseFloor as { status: string; differing: number };
    assert.equal(noise.status, 'measured');
    assert.equal(noise.differing, 0);
    const files = out.files.map((f) => path.basename(f));
    for (const f of [
      'proof-report.v0.json',
      'findings.json',
      'report.html',
      'old.jsonl',
      'new.jsonl',
      'old-noise-1.jsonl',
    ])
      assert.ok(files.includes(f), f);
    const agent = JSON.parse(fs.readFileSync(path.join(dir, 'out/findings.json'), 'utf8'));
    assert.equal(agent.schema, 'rewrite-anything/api-findings@0');
    assert.equal(agent.verdict, 'fail');
    assert.ok(agent.nextActions[0].severity === 'high');
    assert.ok(agent.findings.every((f: { fixHint: string }) => f.fixHint.length > 10));
    const html = fs.readFileSync(path.join(dir, 'out/report.html'), 'utf8');
    assert.match(html, /NO MATCH/);
    assert.match(html, /Did the rewrite open a door/);
    assert.match(html, /NEW OPENED A DOOR|door-opened/);
    const raw = fs.readFileSync(path.join(dir, 'out/exchanges/new.jsonl'), 'utf8');
    assert.ok(!raw.includes('tok.'), 'tokens are redacted in the raw exchange files');
  });

  it('identical apps give parity, exit 0 and a passing verdict', async () => {
    const same = await mk({});
    const out = await runApiParity(config(same, { waivers: [], outDir: path.join(dir, 'same') }), {
      toolVersion: 'test',
    });
    await same.close();
    assert.equal(
      (out.report.summary as { verdict: string }).verdict,
      'pass',
      JSON.stringify(out.findings.filter(counts).map((f) => f.summary)),
    );
    assert.equal(out.exitCode, 0);
  });

  it('--fail-on controls the exit code', async () => {
    const out = await runApiParity(config(b), { toolVersion: 'test', write: false });
    assert.equal(exitCodeFor(out.findings, 'none'), 0);
    assert.equal(exitCodeFor(out.findings, 'high'), 2);
    assert.equal(
      exitCodeFor(
        out.findings.filter((f) => f.severity !== 'high'),
        'high',
      ),
      0,
    );
    assert.deepEqual(out.files, []);
  });

  it('the CLI runs the same thing and uses exit codes 0/2/1', async () => {
    const cfgFile = path.join(dir, 'cli.api.json');
    fs.writeFileSync(
      cfgFile,
      JSON.stringify({
        outDir: path.join(dir, 'cli-out'),
        old: { baseUrl: a.url, reset: 'curl -sf -X POST "$RWA_BASE_URL/__reset" >/dev/null' },
        new: { baseUrl: b.url, reset: 'curl -sf -X POST "$RWA_BASE_URL/__reset" >/dev/null' },
        corpus: [{ kind: 'requests', requests: [{ id: 'p', method: 'GET', path: '/api/profiles/nobody' }] }],
        probes: { enabled: false },
        matrix: { enabled: false },
      }),
    );
    const plan = await cliRun(['prove', 'api', '--config', cfgFile, '--plan']);
    assert.equal(JSON.parse(plan.stdout).requests, 1);
    const ok = await cliRun(['prove', 'api', '--config', cfgFile, '-q']);
    assert.equal(ok.code, 0, ok.stderr);
    assert.ok(fs.existsSync(path.join(dir, 'cli-out/report.html')));
    assert.equal((await cliRun(['prove', 'api', '--config', path.join(dir, 'missing.json')])).code, 1);
    // the old command name is a hidden alias of prove
    const alias = await cliRun([['par', 'ity'].join(''), 'api', '--config', cfgFile, '--plan']);
    assert.equal(JSON.parse(alias.stdout).requests, 1);
    assert.equal((await cliRun(['prove', 'api', '--config', cfgFile, '--fail-on', 'banana'])).code, 1);
  });
});
