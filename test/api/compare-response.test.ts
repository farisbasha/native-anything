import assert from 'node:assert/strict';
import os from 'node:os';
import { after, before, describe, it } from 'node:test';
import { diffJson, shapeOf } from '../../src/modes/api/compare/json.js';
import {
  capturedValues,
  globToRegExp,
  normaliseJson,
  normaliseText,
} from '../../src/modes/api/compare/normalise.js';
import { compareExchanges } from '../../src/modes/api/compare/response.js';
import { compareResponses } from '../../src/modes/api/compare/responses.js';
import { DEFAULT_BODY_NORMALISE, parseApiConfig } from '../../src/modes/api/config.js';
import { loadCorpus } from '../../src/modes/api/corpus/load.js';
import { applyWaivers, counts, type Finding } from '../../src/modes/api/findings.js';
import { replayAll } from '../../src/modes/api/replay/run.js';
import type { ApiConfig, CorpusRequest, Exchange } from '../../src/modes/api/types.js';
import { type FixtureApp, startFixtureApp } from './fixture-app.js';

const opts = DEFAULT_BODY_NORMALISE;
const none = { list: [] };
const ex = (o: Partial<Exchange> = {}): Exchange => ({
  id: 'auth/login',
  side: 'old',
  run: 'old',
  method: 'POST',
  path: '/api/users/login',
  reqHeaders: { Authorization: 'Token secret-token' },
  status: 200,
  headers: { 'content-type': 'application/json' },
  bodyText: '',
  json: { user: { id: 1 } },
  ms: 1,
  unresolved: [],
  captured: {},
  ...o,
});
const cfg0 = parseApiConfig(
  {
    old: { name: 'gin', baseUrl: 'http://a:1' },
    new: { name: 'express', baseUrl: 'http://b:2' },
    corpus: [{ kind: 'bruno', path: 'x' }],
  },
  os.tmpdir(),
);
const cmp = (o: Exchange, n: Exchange, req?: CorpusRequest, cfg: ApiConfig = cfg0): Finding[] =>
  compareExchanges(o, n, {
    cfg,
    oldName: 'gin',
    newName: 'express',
    oldCaptured: none,
    newCaptured: none,
    req,
  });

describe('normalise', () => {
  it('masks ids, timestamps, jwts and uuids by value and key', () => {
    const v = normaliseJson(
      {
        id: 7,
        userId: 'abc',
        at: '2026-01-02T03:04:05Z',
        createdAt: 1700000000000,
        token: 'aaaaaaaa.bbbbbbbb.cccc',
        u: '123e4567-e89b-12d3-a456-426614174000',
        keep: 'x',
      },
      { opts, captured: none },
    );
    assert.deepEqual(v, {
      at: '<ts:9999-99-99T99:99:99Z>',
      createdAt: '<ts:epoch-ms>',
      id: '<id>',
      keep: 'x',
      token: '<jwt>',
      u: '<uuid>',
      userId: '<id>',
    });
  });
  it('masks a timestamp in a non-standard shape but keeps the shape visible', () => {
    const odd = '2026-12-15T19:29:40+00.000000Z';
    const v = normaliseJson(
      { createdAt: odd, other: '2026-12-15T19:29:40.000000Z' },
      { opts, captured: none },
    );
    assert.deepEqual(v, {
      createdAt: '<ts:9999-99-99T99:99:99+99.999999Z>',
      other: '<ts:9999-99-99T99:99:99.999999Z>',
    });
  });
  it('keeps the shape of a timestamp: precision, Z against an offset, T against a space, epoch seconds against milliseconds, string against number', () => {
    const shape = (v: unknown) =>
      (normaliseJson({ created_at: v }, { opts, captured: none }) as { created_at: unknown }).created_at;
    const shapes = [
      shape('2026-01-02T03:04:05.123Z'),
      shape('2026-01-02T03:04:05Z'),
      shape('2026-01-02T03:04:05.123456Z'),
      shape('2026-01-02T03:04:05.123+00:00'),
      shape('2026-01-02 03:04:05'),
      shape('2026-01-02'),
      shape(1700000000),
      shape(1700000000000),
      shape(1700000000.5),
    ];
    assert.equal(new Set(shapes).size, shapes.length, shapes.join(' '));
    // the same shape with other digits is the same token: values are still masked
    assert.equal(shape('2026-01-02T03:04:05.123Z'), shape('2031-11-12T13:14:15.999Z'));
    assert.equal(shape(1700000000), shape(1800000000));
  });
  it('keeps the shape of a timestamp inside a text body', () => {
    assert.equal(
      normaliseText('at 2026-01-02T03:04:05.123Z and 2026-01-02T03:04:05Z', { opts, captured: none }),
      'at <ts:9999-99-99T99:99:99.999Z> and <ts:9999-99-99T99:99:99Z>',
    );
  });
  it('replaces captured values (slugs, tokens) by their variable name, also inside longer strings', () => {
    const c = capturedValues([{ slug: 'hello-world-1', tok: 'abcdef', runId: 'r1' }]);
    const v = normaliseJson(
      { slug: 'hello-world-1', link: '/api/items/hello-world-1/comments', n: 'r1' },
      { opts, captured: c },
    );
    assert.deepEqual(v, { link: '/api/items/<slug>/comments', n: 'r1', slug: '<slug>' });
    assert.equal(normaliseText('see /x/abcdef', { opts, captured: c }), 'see /x/<tok>');
  });
  it('applies mask, ignore and sortArrays paths with * and ** globs', () => {
    const o = {
      ...opts,
      mask: ['user.secret', '**.hash'],
      ignore: ['meta.*'],
      sortArrays: [{ path: 'rows', by: ['k'] }],
    };
    const v = normaliseJson(
      { user: { secret: 'x', a: { hash: 'h' } }, meta: { a: 1 }, rows: [{ k: 'b' }, { k: 'a' }] },
      { opts: o, captured: none },
    );
    assert.deepEqual(v, {
      meta: {},
      rows: [{ k: 'a' }, { k: 'b' }],
      user: { a: { hash: '<masked>' }, secret: '<masked>' },
    });
    assert.ok(globToRegExp('items[].slug').test('items[].slug'));
    assert.ok(!globToRegExp('items[].slug').test('items[].x.slug'));
  });
});

describe('json diff', () => {
  it('reports missing, extra, type and value differences with paths', () => {
    const d = diffJson(
      { a: 1, b: { c: 'x', d: null }, l: [1, 2] },
      { a: 2, b: { c: 'x', e: 1, d: 'n' }, l: [1] },
      opts,
    );
    assert.deepEqual(
      d.map((x) => `${x.kind}:${x.path}`),
      ['changed:a', 'type:b.d', 'extra:b.e', 'missing:l[1]'],
    );
  });
  it('honours float tolerance, null-equals-missing and allowExtraFields', () => {
    assert.equal(diffJson({ x: 1.0000000001 }, { x: 1 }, { ...opts, floatTolerance: 1e-6 }).length, 0);
    assert.equal(diffJson({ x: 1.1 }, { x: 1 }, opts).length, 1);
    assert.equal(diffJson({ a: null }, {}, { ...opts, nullEqualsMissing: true }).length, 0);
    assert.equal(diffJson({}, { a: 1 }, { ...opts, allowExtraFields: true }).length, 0);
  });
  it('shape ignores values', () => {
    assert.deepEqual(shapeOf({ e: { b: ['x', 'y'] }, n: null }), { e: { b: ['string'] }, n: 'null' });
  });
});

describe('response comparator', () => {
  it('identical exchanges give no findings', () => assert.deepEqual(cmp(ex(), ex({ side: 'new' })), []));

  it('status: 5xx on new is high with a fix hint naming the probe', () => {
    const req = {
      id: 'probe/x',
      area: 'probe',
      name: 'x',
      source: 'probe',
      method: 'PUT',
      path: '/api/user',
      headers: {},
      captures: [],
      probe: { kind: 'field-missing', of: 'a', detail: 'user.password omitted' },
    } as CorpusRequest;
    const [f] = cmp(
      ex({ method: 'PUT', path: '/api/user' }),
      ex({
        method: 'PUT',
        path: '/api/user',
        status: 500,
        json: { message: 'data and salt arguments required' },
      }),
      req,
    );
    assert.equal(f.category, 'status');
    assert.equal(f.severity, 'high');
    assert.match(f.fixHint, /PUT \/api\/user \(user\.password omitted\) returns 500 on express/);
    assert.match(f.fixHint, /gin returns 200/);
    assert.match(f.fixHint, /data and salt/);
  });
  it('status: 200 vs 201 is medium, 401 vs 422 is medium, 2xx vs 4xx is high', () => {
    assert.equal(cmp(ex({ status: 200 }), ex({ status: 201 }))[0].severity, 'medium');
    assert.equal(cmp(ex({ status: 401, json: {} }), ex({ status: 422, json: {} }))[0].severity, 'medium');
    assert.equal(cmp(ex({ status: 200 }), ex({ status: 403, json: {} }))[0].severity, 'high');
  });
  it('field added: sensitive names are high and the evidence hides secrets', () => {
    const fs = cmp(
      ex({ json: { profile: { username: 'a' } } }),
      ex({ json: { profile: { username: 'a', email: 'a@x.com', passwordHash: 'abc' } } }),
    );
    assert.equal(fs.length, 1);
    assert.equal(fs[0].category, 'field-added');
    assert.equal(fs[0].severity, 'high');
    assert.match(fs[0].summary, /possible data exposure/);
    assert.deepEqual(
      (fs[0].evidence.new as { path: string; value: unknown }[]).find(
        (x) => x.path === 'profile.passwordHash',
      )?.value,
      '<redacted>',
    );
  });
  it('field removed, type and value differences are separate findings', () => {
    const fs = cmp(ex({ json: { a: 1, b: 'x', c: 5 } }), ex({ json: { b: 2, c: 6 } }));
    assert.deepEqual(fs.map((f) => f.category).sort(), ['field-removed', 'field-type', 'value']);
  });
  it('error bodies: different envelope is error-shape, different wording is error-text', () => {
    const o = ex({ status: 401, json: { errors: { credentials: ['invalid'] } } });
    assert.equal(cmp(o, ex({ status: 401, json: { message: 'nope' } }))[0].category, 'error-shape');
    const t = cmp(o, ex({ status: 401, json: { errors: { credentials: ['Invalid login'] } } }))[0];
    assert.equal(t.category, 'error-text');
    assert.equal(t.severity, 'low');
  });
  it('headers: only the allow-list is compared; content type is its own finding', () => {
    assert.deepEqual(
      cmp(
        ex({ headers: { 'content-type': 'application/json', server: 'a', 'x-powered-by': 'x' } }),
        ex({ headers: { 'content-type': 'application/json', server: 'b' } }),
      ),
      [],
    );
    const fs = cmp(
      ex({ headers: { 'content-type': 'application/json', allow: 'GET' } }),
      ex({ headers: { 'content-type': 'text/html' } }),
    );
    assert.deepEqual(fs.map((f) => f.category).sort(), ['content-type', 'header']);
  });
  it('a request whose variables were never captured is a cascade, not a difference', () => {
    const [f] = cmp(ex({ unresolved: ['slug'] }), ex({ status: 404 }));
    assert.equal(f.cascade, true);
    assert.match(f.fixHint, /Fix the earlier request/);
    assert.equal(counts(f), false);
  });
  it('no response on one side is high', () => {
    const [f] = cmp(ex(), ex({ status: 0, error: 'ECONNRESET', json: undefined }));
    assert.equal(f.category, 'no-response');
  });
  it('repro redacts credentials and passwords', () => {
    const [f] = cmp(
      ex({ reqBody: '{"user":{"password":"hunter2","email":"a@b.c"}}' }),
      ex({ status: 500, reqBody: '{"user":{"password":"hunter2","email":"a@b.c"}}' }),
    );
    assert.equal(f.repro?.headers?.Authorization, 'Token <redacted>');
    assert.ok(!f.repro?.body?.includes('hunter2'));
  });
  it('waivers excuse findings by area, step glob, category and text; unused waivers are reported', () => {
    const fs = cmp(ex({ status: 200 }), ex({ status: 201 }));
    const r = applyWaivers(fs, [
      { id: 'w1', area: 'response', step: 'auth/*', category: 'status', reason: 'spec says 201' },
      { id: 'w2', category: 'value', reason: 'unused' },
    ]);
    assert.equal(fs[0].waiver, 'w1');
    assert.deepEqual(r.unused, ['w2']);
  });
});

describe('compare two live fixture apps (end to end, loopback)', () => {
  let a: FixtureApp;
  let b: FixtureApp;
  let cfg: ApiConfig;
  before(async () => {
    a = await startFixtureApp({ variant: 'old', drift: { noise: true } });
    b = await startFixtureApp({
      variant: 'new',
      drift: { noise: true, loginStatus: true, putCrash: true, leakEmail: true, slug: true },
    });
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
                id: 'auth/login',
                method: 'POST',
                path: '/api/users/login',
                json: { user: { email: 'u_{{uid}}@x.com', password: 'pw' } },
              },
              {
                id: 'auth/login-bad',
                method: 'POST',
                path: '/api/users/login',
                json: { user: { email: 'u_{{uid}}@x.com', password: 'WRONG' } },
              },
              {
                id: 'user/update',
                method: 'PUT',
                path: '/api/user',
                headers: { Authorization: 'Token {{tok}}' },
                json: { user: { bio: 'hi', password: 'pw' } },
              },
              {
                id: 'items/create',
                method: 'POST',
                path: '/api/items',
                headers: { Authorization: 'Token {{tok}}' },
                json: { item: { title: 'Hello {{uid}}' } },
              },
              { id: 'items/get', method: 'GET', path: '/api/items/{{slug}}' },
              { id: 'profile/get', method: 'GET', path: '/api/profiles/u_{{uid}}' },
            ],
          },
        ],
        probes: { maxPerRequest: 20 },
        noiseRuns: 1,
      },
      os.tmpdir(),
    );
  });
  after(async () => {
    await a.close();
    await b.close();
  });

  it('finds the planted drifts, masks slugs/tokens/ids, flags the random field as noise', async () => {
    const c = loadCorpus(cfg);
    const [o, n, o2] = await replayAll(cfg, c.main, c.probes, c.vars);
    const r = compareResponses(cfg, c.requests, o, n, [o2]);
    const real = r.findings.filter(counts);
    const cats = (step: string) => real.filter((f) => f.step === step).map((f) => f.category);
    assert.deepEqual(cats('auth/login-bad'), ['status']);
    assert.deepEqual(cats('profile/get'), ['field-added']);
    assert.equal(real.find((f) => f.step === 'profile/get')?.severity, 'high');
    assert.deepEqual(cats('items/create'), [], 'different slugs are masked through captured values');
    assert.deepEqual(cats('items/get'), []);
    assert.deepEqual(cats('auth/register'), [], 'tokens, ids and timestamps are masked');
    // the PUT crash only shows when the password is omitted: a generated probe finds it
    const crash = real.find(
      (f) => f.step.startsWith('probe/') && f.category === 'status' && f.fixHint.includes('returns 500'),
    );
    assert.ok(crash, 'probe finds the 500');
    assert.match(crash.fixHint, /user\.password omitted/);
    // `trace` is random per response: it differs between two OLD runs, so it is noise, not a verdict input
    const login = r.findings.filter((f) => f.step === 'auth/login');
    assert.ok(login.length > 0 && login.every((f) => f.noise));
    assert.ok(r.noise.differing >= 1 && r.noise.steps.includes('auth/login'));
    assert.equal(r.noise.runs, 1);
    assert.ok(r.compared >= c.requests.length - 1);
  });
});
