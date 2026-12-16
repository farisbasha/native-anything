import assert from 'node:assert/strict';
import os from 'node:os';
import { after, before, describe, it } from 'node:test';
import { parseApiConfig } from '../../src/modes/api/config.js';
import { loadCorpus } from '../../src/modes/api/corpus/load.js';
import { counts } from '../../src/modes/api/findings.js';
import { accessOf, compareMatrix, matrixHooks, matrixOf } from '../../src/modes/api/matrix/matrix.js';
import { replayAll } from '../../src/modes/api/replay/run.js';
import type { ApiConfig } from '../../src/modes/api/types.js';
import { type FixtureApp, startFixtureApp } from './fixture-app.js';

/** The raw config a parsed config came from (only what the tests change). */
function rawOf(c: ApiConfig) {
  return {
    old: { name: c.old.name, baseUrl: c.old.baseUrl, reset: c.old.reset },
    new: { name: c.new.name, baseUrl: c.new.baseUrl, reset: c.new.reset },
    corpus: c.corpus,
    probes: { enabled: false },
    roles: c.roles,
  };
}

describe('access classes', () => {
  it('maps status codes', () => {
    assert.deepEqual([200, 204, 302, 401, 403, 404, 422, 500, 0].map(accessOf), [
      'allowed',
      'allowed',
      'allowed',
      'denied',
      'denied',
      'rejected',
      'rejected',
      'error',
      'none',
    ]);
  });
});

describe('permission matrix against two live fixture apps', () => {
  let a: FixtureApp;
  let b: FixtureApp;
  let cfg: ApiConfig;
  before(async () => {
    a = await startFixtureApp({ variant: 'old' });
    b = await startFixtureApp({ variant: 'new', drift: { openDoor: true } });
    const reset = 'curl -sf -X POST "$RWA_BASE_URL/__reset" >/dev/null';
    cfg = parseApiConfig(
      {
        old: { name: 'old-app', baseUrl: a.url, reset },
        new: { name: 'new-app', baseUrl: b.url, reset },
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
                id: 'items/create',
                method: 'POST',
                path: '/api/items',
                headers: { Authorization: 'Token {{tok}}' },
                json: { item: { title: 'Mine {{uid}}' } },
              },
              {
                id: 'admin/users',
                method: 'GET',
                path: '/api/admin/users',
                headers: { Authorization: 'Token {{tok}}' },
              },
              {
                id: 'items/delete',
                method: 'DELETE',
                path: '/api/items/{{slug}}',
                headers: { Authorization: 'Token {{tok}}' },
              },
            ],
          },
        ],
        probes: { enabled: false },
        // writes by other roles would create state the later steps depend on (see docs/api-mode.md)
        matrix: { methods: ['GET', 'DELETE'] },
        noiseRuns: 1,
        roles: [
          {
            name: 'bob',
            setup: [
              {
                method: 'POST',
                path: '/api/users',
                json: { user: { username: 'bob_{{uid}}', email: 'bob_{{uid}}@x.com', password: 'pw' } },
                captures: [{ var: 'tok_bob', from: 'body.user.token' }],
              },
            ],
            headers: { Authorization: 'Token {{tok_bob}}' },
          },
        ],
      },
      os.tmpdir(),
    );
  });
  after(async () => {
    await a.close();
    await b.close();
  });

  it('finds the door the rewrite opened, and nothing else', async () => {
    const c = loadCorpus(cfg);
    const [o, n, o2] = await replayAll(cfg, c.main, c.probes, c.vars, matrixHooks(cfg));
    const mo = matrixOf(o);
    assert.deepEqual(mo?.roles, ['anon', 'bob']);
    assert.deepEqual(
      mo?.rows.map((r) => r.endpoint),
      ['GET /api/admin/users', 'DELETE /api/items/{{slug}}'],
    );
    const del = mo?.rows[1];
    assert.equal(del?.cells.anon.access, 'denied');
    assert.equal(del?.cells.bob.status, 403, "a stranger may not delete the owner's item");
    assert.equal(del?.cells['as-written'].status, 204);
    const r = compareMatrix(cfg, mo, matrixOf(n), [matrixOf(o2)]);
    const real = r.findings.filter(counts);
    assert.equal(real.length, 1);
    assert.equal(real[0].category, 'door-opened');
    assert.equal(real[0].severity, 'high');
    assert.equal(real[0].id, 'permission:GET /api/admin/users:anon');
    assert.match(real[0].fixHint, /anonymous callers call GET \/api\/admin\/users \(200\).*refuses with 401/);
    assert.ok(r.rows.length === 2 && r.roles.includes('as-written'));
  });

  it('tries write methods in isolation: one reset per endpoint and role, and finds a write door', async () => {
    const c2 = await startFixtureApp({ variant: 'new', drift: { strangerDelete: true } });
    try {
      const iso = parseApiConfig(
        {
          ...rawOf(cfg),
          new: {
            name: 'new-app',
            baseUrl: c2.url,
            reset: 'curl -sf -X POST "$RWA_BASE_URL/__reset" >/dev/null',
          },
          matrix: { isolatedWrites: true },
          noiseRuns: 0,
        },
        os.tmpdir(),
      );
      const c = loadCorpus(iso);
      const [o, n] = await replayAll(iso, c.main, c.probes, c.vars, matrixHooks(iso));
      const mo = matrixOf(o);
      const del = mo?.rows.find((r) => r.endpoint.startsWith('DELETE'));
      assert.equal(del?.cells.anon.access, 'denied');
      assert.equal(del?.cells.bob.status, 403);
      assert.equal(del?.cells['as-written'].status, 204);
      // the isolated trial of the corpus's own item did not delete it before the later endpoints ran
      assert.ok(mo?.rows.find((r) => r.endpoint === 'POST /api/items')?.cells.bob);
      const r = compareMatrix(iso, mo, matrixOf(n), []);
      const real = r.findings.filter(counts);
      assert.ok(
        real.some(
          (f) => f.id === 'permission:DELETE /api/items/{{slug}}:bob' && f.category === 'door-opened',
        ),
        JSON.stringify(real.map((f) => f.id)),
      );
    } finally {
      await c2.close();
    }
  });

  it('skips roles whose setup failed and unresolved requests; honours the method filter', async () => {
    const bad = {
      ...cfg,
      roles: [{ ...cfg.roles[0], setup: [{ method: 'POST', path: '/api/users', json: {} }] }],
      matrix: { ...cfg.matrix, methods: ['GET'] },
      noiseRuns: 0,
    };
    const c = loadCorpus(bad);
    const [o] = await replayAll(bad, c.main, c.probes, c.vars, matrixHooks(bad));
    const m = matrixOf(o);
    assert.deepEqual(m?.setupFailed, ['bob']);
    assert.deepEqual(
      m?.rows.map((r) => r.endpoint),
      ['GET /api/admin/users'],
    );
    assert.equal(m?.rows[0].cells.bob, undefined);
    assert.ok(m?.rows[0].cells.anon);
  });
});
