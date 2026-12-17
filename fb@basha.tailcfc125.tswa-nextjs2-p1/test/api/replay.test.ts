import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { parseApiConfig } from '../../src/modes/api/config.js';
import { autoCapture, initialVars, resolve } from '../../src/modes/api/replay/engine.js';
import { send } from '../../src/modes/api/replay/http.js';
import { LifecycleError, reset, sideEnv, waitReady } from '../../src/modes/api/replay/lifecycle.js';
import { planRuns, replayAll } from '../../src/modes/api/replay/run.js';
import type { ApiConfig, CorpusRequest } from '../../src/modes/api/types.js';
import { type FixtureApp, startFixtureApp } from './fixture-app.js';

const req = (o: Partial<CorpusRequest> & Pick<CorpusRequest, 'id' | 'method' | 'path'>): CorpusRequest => ({
  area: 'a',
  name: o.id,
  source: 'config',
  headers: {},
  captures: [],
  ...o,
});

const corpus: CorpusRequest[] = [
  req({
    id: 'auth/register',
    method: 'POST',
    path: '/api/users',
    body: '{"user":{"username":"u_{{uid}}","email":"u_{{uid}}@x.com","password":"pw"}}',
    captures: [{ var: 'tok', from: 'body.user.token' }],
  }),
  req({
    id: 'items/create',
    method: 'POST',
    path: '/api/items',
    headers: { Authorization: 'Token {{tok}}' },
    body: '{"item":{"title":"Hello World {{uid}}"}}',
  }),
  req({ id: 'items/get', method: 'GET', path: '/api/items/{{slug}}' }),
  req({ id: 'items/get-ghost', method: 'GET', path: '/api/items/{{never_set}}' }),
];

let a: FixtureApp;
let b: FixtureApp;
let cfg: ApiConfig;
before(async () => {
  a = await startFixtureApp({ variant: 'old' });
  b = await startFixtureApp({ variant: 'new', drift: { slug: true } });
  cfg = parseApiConfig(
    {
      old: { name: 'old-app', baseUrl: a.url, reset: 'curl -sf -X POST "$RWA_BASE_URL/__reset" >/dev/null' },
      new: { name: 'new-app', baseUrl: b.url, reset: 'curl -sf -X POST "$RWA_BASE_URL/__reset" >/dev/null' },
      corpus: [{ kind: 'requests', requests: [] }],
      determinism: { runId: 'r7', clockHeader: 'X-Now', clock: '2026-01-01T00:00:00Z' },
    },
    os.tmpdir(),
  );
});
after(async () => {
  await a.close();
  await b.close();
});

describe('request resolution', () => {
  it('adds the default headers unless the request sets them (any case)', () => {
    const c2 = parseApiConfig(
      {
        old: { name: 'o', baseUrl: a.url },
        new: { name: 'n', baseUrl: b.url },
        corpus: [{ kind: 'requests', requests: [] }],
        headers: { Accept: 'application/json', 'X-Tenant': '{{tenant}}' },
      },
      os.tmpdir(),
    );
    const vars = initialVars(c2, 'old', {});
    vars.set('tenant', 't1');
    const plain = resolve({ ...corpus[0], headers: {} }, vars, c2);
    assert.equal(plain.headers.Accept, 'application/json');
    assert.equal(plain.headers['X-Tenant'], 't1');
    const own = resolve({ ...corpus[0], headers: { accept: 'text/plain' } }, vars, c2);
    assert.equal(own.headers.accept, 'text/plain');
    assert.equal(own.headers.Accept, undefined);
    const empty = resolve({ ...corpus[0], headers: { Accept: '' } }, vars, c2);
    assert.equal(empty.headers.Accept, '');
  });

  it('substitutes variables, adds Content-Type and the clock header, flags unresolved', () => {
    const vars = initialVars(cfg, 'old', { shop: 's' });
    vars.set('tok', 'T');
    const r = resolve(corpus[1], vars, cfg);
    assert.equal(r.headers.Authorization, 'Token T');
    assert.equal(r.headers['Content-Type'], 'application/json');
    assert.equal(r.headers['X-Now'], '2026-01-01T00:00:00Z');
    assert.ok(r.body?.includes('Hello World r7'));
    const g = resolve(corpus[3], vars, cfg);
    assert.deepEqual(g.unresolved, ['never_set']);
    assert.equal(g.path, '/api/items/UNSET_never_set');
  });
  it('sends no Content-Type when contentType is null', () => {
    const r = resolve({ ...corpus[0], contentType: null }, initialVars(cfg, 'old', {}), cfg);
    assert.equal(r.headers['Content-Type'], undefined);
  });
  it('auto-capture picks the shallowest match for the configured keys', () => {
    const got = autoCapture({ item: { id: 5, author: { id: 9 }, slug: 'x' }, token: 't' }, [
      'id',
      'slug',
      'token',
    ]);
    assert.deepEqual(got, { token: 't', id: '5', slug: 'x' });
    assert.deepEqual(autoCapture([{ id: 1 }, { id: 2 }], ['id']), { id: '1' });
  });
});

describe('http and lifecycle', () => {
  it('records status, lowercase headers and parsed JSON; reports connection errors without throwing', async () => {
    const ok = await send(a.url, { method: 'GET', path: '/api/items', headers: {} }, 2000);
    assert.equal(ok.status, 200);
    assert.match(ok.headers['content-type'], /json/);
    assert.deepEqual(ok.json, { items: [], itemsCount: 0 });
    const bad = await send('http://127.0.0.1:1', { method: 'GET', path: '/', headers: {} }, 2000);
    assert.equal(bad.status, 0);
    assert.ok(bad.error);
  });
  it('reset runs the command with RWA_* env and waits for readiness', async () => {
    await send(
      a.url,
      {
        method: 'POST',
        path: '/api/users',
        headers: { 'Content-Type': 'application/json' },
        body: '{"user":{"username":"z","email":"z@x"}}',
      },
      2000,
    );
    assert.equal(a.users.length, 1);
    await reset(cfg, 'old');
    assert.equal(a.users.length, 0);
    const env = sideEnv(cfg, 'new', { smtpHost: '127.0.0.1', smtpPort: 2525 });
    assert.equal(env.RWA_SIDE, 'new');
    assert.equal(env.RWA_BASE_URL, b.url);
    assert.equal(env.RWA_RUN_ID, 'r7');
    assert.equal(env.RWA_SMTP_PORT, '2525');
    assert.equal(env.RWA_CLOCK, '2026-01-01T00:00:00Z');
  });
  it('a failing reset throws with the command output; a dead side times out', async () => {
    const bad = { ...cfg, old: { ...cfg.old, reset: 'echo boom >&2; exit 3' } };
    await assert.rejects(
      () => reset(bad, 'old'),
      (e: unknown) => e instanceof LifecycleError && /exit 3.*boom/s.test(e.message),
    );
    await assert.rejects(
      () => waitReady({ ...cfg.old, baseUrl: 'http://127.0.0.1:1', ready: { timeoutMs: 400 } }, 'old'),
      /did not answer/,
    );
  });
  it('runs start and stop commands around the plan', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-life-'));
    const log = path.join(d, 'log');
    const c = {
      ...cfg,
      old: { ...cfg.old, start: `echo start-old >> ${log}`, stop: `echo stop-old >> ${log}` },
      new: { ...cfg.new, start: `echo start-new >> ${log}` },
      noiseRuns: 0,
    };
    await replayAll(c, [], [], {});
    assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['start-old', 'start-new', 'stop-old']);
    fs.rmSync(d, { recursive: true });
  });
});

describe('replay', () => {
  it('plans old, new, then noise runs of old', () => {
    assert.deepEqual(
      planRuns({ ...cfg, noiseRuns: 2 }).map((p) => `${p.label}:${p.side}`),
      ['old:old', 'new:new', 'old-noise-1:old', 'old-noise-2:old'],
    );
  });

  it('runs the corpus on each side from a clean reset, chaining captured values per side', async () => {
    const results = await replayAll({ ...cfg, noiseRuns: 1 }, corpus.slice(0, 3), [], {});
    assert.deepEqual(
      results.map((r) => r.label),
      ['old', 'new', 'old-noise-1'],
    );
    const [o, n, o2] = results;
    // slug is captured from each side's own response; the follow-up GET found the item on both
    assert.equal(o.vars.slug, 'hello-world-r7');
    assert.equal(n.vars.slug, 'hello-world-r7-1');
    assert.equal(o.exchanges[2].status, 200);
    assert.equal(n.exchanges[2].status, 200);
    assert.equal(o.exchanges[2].path, '/api/items/hello-world-r7');
    assert.equal(n.exchanges[2].path, '/api/items/hello-world-r7-1');
    // tokens are random per run: the noise run saw a different token, same status
    assert.notEqual(o.vars.tok, o2.vars.tok);
    assert.equal(o.exchanges[0].captured.tok, o.vars.tok);
    assert.equal(o2.exchanges[2].status, 200);
  });

  it('marks requests whose variables were never captured, and does not capture from probes', async () => {
    const probe = req({
      id: 'probe/x',
      method: 'GET',
      path: '/api/items/{{slug}}',
      source: 'probe',
      captures: [{ var: 'bad', from: 'status' }],
    });
    const [o] = await replayAll({ ...cfg, noiseRuns: 0 }, corpus, [probe], {});
    const ghost = o.exchanges.find((e) => e.id === 'items/get-ghost');
    assert.deepEqual(ghost?.unresolved, ['never_set']);
    assert.equal(ghost?.status, 404);
    const p = o.exchanges.find((e) => e.id === 'probe/x');
    assert.deepEqual(p?.unresolved, []);
    assert.equal(o.vars.bad, undefined);
  });

  it('calls hooks in order: afterReset, beforeStep, afterStep, afterRun', async () => {
    const seen: string[] = [];
    await replayAll(
      { ...cfg, noiseRuns: 0 },
      corpus.slice(0, 1),
      [],
      {},
      {
        afterReset: async (c) => void seen.push(`reset:${c.label}`),
        beforeStep: async (_c, r) => void seen.push(`before:${r.id}`),
        afterStep: async (_c, ex) => void seen.push(`after:${ex.id}:${ex.status}`),
        afterRun: async (c, res) => void seen.push(`run:${c.label}:${res.exchanges.length}`),
      },
    );
    assert.deepEqual(seen.slice(0, 5), [
      'reset:old',
      'before:auth/register',
      'after:auth/register:201',
      'run:old:1',
      'reset:new',
    ]);
  });
});
