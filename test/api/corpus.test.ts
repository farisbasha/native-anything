import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { parseApiConfig } from '../../src/modes/api/config.js';
import { importBruno, parseBru } from '../../src/modes/api/corpus/bruno.js';
import { loadCorpus } from '../../src/modes/api/corpus/load.js';
import { importOpenApi } from '../../src/modes/api/corpus/openapi.js';
import { importPostman, parseTestScript } from '../../src/modes/api/corpus/postman.js';
import { generateProbes, leafPaths } from '../../src/modes/api/corpus/probes.js';
import { stripBase } from '../../src/modes/api/corpus/shared.js';
import type { CorpusRequest } from '../../src/modes/api/types.js';
import { asVarValue, dig, findVars, substitute } from '../../src/modes/api/vars.js';

const fx = path.resolve(import.meta.dirname, '../../../test/fixtures/api');

describe('variables', () => {
  it('finds and substitutes per mode, flags unresolved', () => {
    assert.deepEqual(findVars('/a/{{x}}/{{ y }}/{{x}}'), ['x', 'y']);
    const vars = new Map([
      ['x', 'ünï/1'],
      ['q', 'say "hi"'],
    ]);
    assert.equal(substitute('/a/{{x}}', vars, 'url').text, '/a/%C3%BCn%C3%AF%2F1');
    assert.equal(substitute('{"b":"{{q}}"}', vars, 'json').text, '{"b":"say \\"hi\\""}');
    const r = substitute('/{{nope}}/{{x}}', vars, 'raw');
    assert.deepEqual(r.unresolved, ['nope']);
    assert.equal(r.text, '/UNSET_nope/ünï/1');
  });
  it('digs paths and stringifies scalars only', () => {
    const o = { a: { b: [{ c: 7 }] }, s: 'x' };
    assert.equal(dig(o, 'a.b[0].c'), 7);
    assert.equal(dig(o, 'a.z.c'), undefined);
    assert.equal(asVarValue(7), '7');
    assert.equal(asVarValue({}), undefined);
  });
});

describe('bruno import', () => {
  it('parses a .bru file: method, url, headers, body, captures, status', () => {
    const p = parseBru(
      `meta {\n  name: X\n  seq: 3\n}\n\nput {\n  url: {{host}}/a\n}\n\nheaders {\n  A: 1\n  ~B: 2\n}\n\nbody:json {\n  {"a": 1}\n}\n\nassert {\n  res.status: eq 204\n}\n\nscript:post-response {\n  bru.setVar("h", res.headers.location);\n  bru.setVar("n", res.body.a[2].b);\n}\n`,
    );
    assert.equal(p?.method, 'PUT');
    assert.deepEqual(p?.headers, { A: '1' });
    assert.equal(p?.body, '{"a": 1}');
    assert.equal(p?.expectStatus, 204);
    assert.deepEqual(p?.captures, [
      { var: 'h', from: 'header.location' },
      { var: 'n', from: 'body.a[2].b' },
    ]);
    assert.equal(p?.seq, 3);
  });

  it('imports a collection folder in seq order with areas, captures and env vars', () => {
    const r = importBruno(path.join(fx, 'bruno'));
    assert.deepEqual(
      r.requests.map((x) => x.id),
      ['auth/01-register', 'items/01-create', 'items/02-list'],
    );
    const reg = r.requests[0];
    assert.equal(reg.path, '/api/users');
    assert.deepEqual(reg.captures, [{ var: 'token', from: 'body.user.token' }]);
    assert.equal(reg.expectStatus, 201);
    const create = r.requests[1];
    assert.equal(create.headers.Authorization, 'Bearer {{token}}');
    const list = r.requests[2];
    assert.equal(list.path, '/api/items?limit=10');
    assert.deepEqual(list.headers, { Authorization: 'Token {{token}}' });
    assert.deepEqual(list.captures, [
      { var: 'first_id', from: 'body.items[0].id' },
      { var: 'loc', from: 'header.location' },
    ]);
    assert.deepEqual(r.vars, { shopName: 'demo' });
  });

  it('fails clearly on a missing folder', () => {
    assert.throws(() => importBruno('/nope/nowhere'), /not found/);
  });
});

describe('postman import', () => {
  const r = importPostman(path.join(fx, 'postman.json'));
  it('flattens folders, strips the base URL, inherits auth, drops disabled headers', () => {
    assert.equal(r.requests.length, 3);
    const [login, order] = r.requests;
    assert.equal(login.path, '/login');
    assert.equal(login.area, 'auth');
    assert.equal(login.headers.Authorization, undefined, 'request-level noauth overrides collection auth');
    assert.equal(order.path, '/orders/{{order_id}}?expand=lines');
    assert.equal(order.headers.Authorization, 'Bearer {{token}}');
    assert.equal(order.headers['X-Off'], undefined);
  });
  it('reads test scripts for captures and expected status', () => {
    assert.equal(r.requests[0].expectStatus, 200);
    assert.deepEqual(r.requests[0].captures, [
      { var: 'token', from: 'body.access.token' },
      { var: 'session', from: 'header.x-session' },
    ]);
    assert.deepEqual(parseTestScript('pm.expect(pm.response.code).to.eql(404);').expectStatus, 404);
  });
  it('warns about unsupported bodies and keeps collection variables except the base URL', () => {
    assert.ok(r.warnings.some((w) => w.includes('formdata')));
    assert.deepEqual(r.vars, { tenant: 'acme' });
  });
  it('rejects a file that is not a collection', () => {
    assert.throws(() => importPostman(path.join(fx, 'openapi.yaml')), /Unexpected|not a Postman/);
  });
});

describe('openapi import', () => {
  const r = importOpenApi(path.join(fx, 'openapi.yaml'));
  const by = (id: string) => r.requests.find((x) => x.id.endsWith(id)) as CorpusRequest;
  it('creates one request per operation, auth first, DELETE last', () => {
    assert.equal(r.requests.length, 5);
    assert.equal(r.requests[0].method, 'POST');
    assert.ok(r.requests[0].path === '/login');
    assert.equal(r.requests[r.requests.length - 1].method, 'DELETE');
  });
  it('fills path params, required query params and security headers', () => {
    assert.equal(by('getpet').path, '/pets/{{petId}}');
    assert.equal(by('listpets').path, '/pets?limit=20');
    assert.equal(by('getpet').headers.Authorization, 'Bearer {{token}}');
    assert.equal(by('login').headers.Authorization, undefined, 'security: [] opts out');
    assert.equal(by('createpet').expectStatus, 201);
  });
  it('generates a body from the schema ($ref, enum, format, readOnly skipped)', () => {
    const body = JSON.parse(by('createpet').body ?? '{}');
    assert.deepEqual(body, {
      name: 'RWA sample {{runId}}',
      email: 'rwa-{{runId}}@example.com',
      kind: 'cat',
      tags: ['string'],
    });
  });
});

describe('probes', () => {
  const reg: CorpusRequest = {
    id: 'auth/register',
    area: 'auth',
    name: 'r',
    source: 'bruno',
    method: 'POST',
    path: '/api/users',
    headers: { Authorization: 'Token {{token}}' },
    body: '{"user":{"email":"a@b.c","age":3,"name":"x"}}',
    captures: [],
  };
  const get: CorpusRequest = {
    ...reg,
    id: 'items/get',
    method: 'GET',
    path: '/api/items/{{item_id}}',
    body: undefined,
  };
  const probes = generateProbes([reg, get], { maxPerRequest: 100 });
  const kinds = (of: string) => new Set(probes.filter((p) => p.probe?.of === of).map((p) => p.probe?.kind));

  it('derives auth, body, field and method probes for a write request', () => {
    const k = kinds('auth/register');
    for (const want of [
      'auth-missing',
      'auth-garbage',
      'auth-wrong-scheme',
      'body-empty-object',
      'body-bad-json',
      'field-missing',
      'field-null',
      'field-wrong-type',
      'field-empty-string',
      'field-too-long',
      'method-unsupported',
    ])
      assert.ok(k.has(want), want);
    const missing = probes.find((p) => p.probe?.kind === 'auth-missing');
    assert.equal(missing?.headers.Authorization, undefined);
    const wrong = probes.find((p) => p.probe?.detail === 'user.age has the wrong type');
    assert.equal(JSON.parse(wrong?.body ?? '{}').user.age, 'not-a-number');
    const omitted = probes.find((p) => p.probe?.detail === 'user.email omitted');
    assert.deepEqual(JSON.parse(omitted?.body ?? '{}').user, { age: 3, name: 'x' });
  });
  it('sends the JSON body as text/plain for the 415 probe, without the original Content-Type header', () => {
    const withCt = {
      ...reg,
      id: 'auth/register-ct',
      path: '/api/other',
      headers: { ...reg.headers, 'Content-Type': 'application/json' },
    };
    const p = generateProbes([withCt], { maxPerRequest: 1 }).find(
      (x) => x.probe?.kind === 'media-type-unsupported',
    );
    assert.equal(p?.contentType, 'text/plain');
    assert.equal(p?.body, withCt.body);
    assert.ok(!Object.keys(p?.headers ?? {}).some((k) => k.toLowerCase() === 'content-type'));
  });
  it('derives unknown-id and pagination probes for reads', () => {
    assert.ok(kinds('items/get').has('unknown-id'));
    assert.ok(probes.some((p) => p.path === '/api/items/rwa-does-not-exist-0'));
    const col = generateProbes([{ ...get, path: '/api/items?limit=5' }], { maxPerRequest: 100 });
    assert.ok(col.some((p) => p.path === '/api/items?limit=-1'));
    assert.ok(col.some((p) => p.path === '/api/items?limit=abc'));
  });
  it('honours the per-request cap, kind filter, uniqueness and adds one unknown route', () => {
    const capped = generateProbes([reg], { maxPerRequest: 3 });
    const counted = capped.filter((p) => p.probe?.of === 'auth/register');
    // the 405 and 415 probes are outside the cap
    assert.equal(
      counted.filter((p) => !['method-unsupported', 'media-type-unsupported'].includes(p.probe?.kind ?? ''))
        .length,
      3,
    );
    assert.deepEqual(
      counted
        .map((p) => p.probe?.kind)
        .filter((k) => k === 'method-unsupported' || k === 'media-type-unsupported')
        .sort(),
      ['media-type-unsupported', 'method-unsupported'],
    );
    const only = generateProbes([reg], { maxPerRequest: 50, kinds: ['auth-missing'] });
    assert.deepEqual(new Set(only.map((p) => p.probe?.kind)), new Set(['auth-missing']));
    assert.equal(new Set(probes.map((p) => p.id)).size, probes.length);
    assert.equal(probes.filter((p) => p.id === 'probe/unknown-route').length, 1);
  });
  it('probes an endpoint once and finds leaf paths', () => {
    const twice = generateProbes([reg, { ...reg, id: 'auth/register-2' }], { maxPerRequest: 100 });
    assert.equal(twice.filter((p) => p.probe?.of === 'auth/register-2').length, 0);
    assert.deepEqual(leafPaths({ a: { b: 1, c: { d: 2 } }, e: [1] }), [['a', 'b'], ['a', 'c', 'd'], ['e']]);
  });
});

describe('loadCorpus', () => {
  it('merges sources, adds config requests, probes last, ids unique', () => {
    const cfg = parseApiConfig(
      {
        old: { baseUrl: 'http://a:1' },
        new: { baseUrl: 'http://b:2' },
        corpus: [
          { kind: 'bruno', path: 'bruno' },
          {
            kind: 'requests',
            requests: [{ method: 'get', path: '/health', json: undefined, expectStatus: 200 }],
          },
        ],
        probes: { maxPerRequest: 4 },
      },
      fx,
    );
    const c = loadCorpus(cfg);
    assert.equal(c.main.length, 4);
    assert.ok(c.probes.length > 0 && c.probes.every((p) => p.source === 'probe'));
    assert.equal(new Set(c.requests.map((r) => r.id)).size, c.requests.length);
    assert.equal(c.vars.shopName, 'demo');
    assert.equal(c.main[3].method, 'GET');
  });
  it('strips base URLs in both syntaxes', () => {
    const b = new Set(['host']);
    assert.equal(stripBase('{{host}}/x?y=1', b), '/x?y=1');
    assert.equal(stripBase('https://api.example.com:8080/x', b), '/x');
    assert.equal(stripBase('{{host}}', b), '/');
  });
});
