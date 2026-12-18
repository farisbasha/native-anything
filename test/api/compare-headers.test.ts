import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { cookieShape } from '../../src/modes/api/compare/cookies.js';
import {
  BEHAVIOUR_HEADERS,
  canonCacheControl,
  canonRelativeDate,
  contentTypeParams,
  NOT_BEHAVIOUR,
} from '../../src/modes/api/compare/headers.js';
import { compareExchanges } from '../../src/modes/api/compare/response.js';
import { DEFAULT_HEADERS, parseApiConfig } from '../../src/modes/api/config.js';
import type { ApiConfig, Exchange } from '../../src/modes/api/types.js';
import { BENIGN, type HeaderCase, PLANTED } from './header-cases.js';

const cfgOf = (normalise?: Record<string, unknown>): ApiConfig =>
  parseApiConfig(
    {
      old: { name: 'old', baseUrl: 'http://a:1' },
      new: { name: 'new', baseUrl: 'http://b:2' },
      corpus: [{ kind: 'bruno', path: 'x' }],
      ...(normalise ? { normalise } : {}),
    },
    os.tmpdir(),
  );

const ex = (
  headers: Record<string, string>,
  status: number,
  setCookies?: string[],
  receivedAt?: string,
): Exchange => ({
  id: 'r/1',
  side: 'old',
  run: 'old',
  method: 'GET',
  path: '/api/x',
  reqHeaders: {},
  status,
  headers,
  bodyText: '{}',
  json: (headers['content-type'] ?? '').includes('json') ? {} : undefined,
  ms: 1,
  unresolved: [],
  captured: {},
  setCookies,
  ...(receivedAt ? { receivedAt: Date.parse(receivedAt) } : {}),
});

export function judgeCase(c: HeaderCase, cfg: ApiConfig = cfgOf()) {
  const s = c.status ?? 200;
  return compareExchanges(
    ex(c.old, s, c.oldCookies, c.oldReceivedAt),
    ex(c.new, s, c.newCookies, c.newReceivedAt),
    {
      cfg,
      oldName: 'old',
      newName: 'new',
      oldCaptured: { list: [] },
      newCaptured: { list: [] },
    },
  );
}

describe('response headers: planted defects are caught', () => {
  for (const c of PLANTED)
    it(`${c.id}: ${c.what}`, () => {
      const f = judgeCase(c);
      assert.ok(f.length > 0, 'no finding');
      assert.ok(
        f.every((x) => x.category === 'header' || x.category === 'cookie'),
        JSON.stringify(f),
      );
    });
});

describe('response headers: benign differences are not findings', () => {
  for (const c of BENIGN)
    it(`${c.id}: ${c.what}`, () => {
      assert.deepEqual(
        judgeCase(c).map((f) => f.summary),
        [],
      );
    });
});

describe('response headers: which are compared', () => {
  it('the default list is content-type plus every behaviour header, and keeps the four of before', () => {
    const c = cfgOf();
    assert.deepEqual(c.normalise.headers, DEFAULT_HEADERS);
    for (const h of [
      'content-type',
      'www-authenticate',
      'allow',
      'location',
      'access-control-allow-origin',
      'accept',
    ])
      assert.ok(c.normalise.headers.includes(h), h);
    assert.equal(c.normalise.cookies, true);
  });
  it('a config list adds names; it cannot remove a behaviour header (stricter only)', () => {
    const c = cfgOf({ headers: ['content-type', 'X-Action-Redirect'] });
    assert.ok(c.normalise.headers.includes('x-action-redirect'));
    assert.ok(c.normalise.headers.includes('allow'));
    const f = judgeCase(PLANTED.find((p) => p.id === 'allow-on-405-dropped') as HeaderCase, c);
    assert.equal(f.length, 1);
  });
  it('a name the config lists is compared as text, as before (no canonical form: stricter only)', () => {
    const listed = cfgOf({ headers: ['content-type', 'vary', 'access-control-allow-methods'] });
    const reordered = {
      id: 'x',
      what: 'x',
      old: { vary: 'Origin, Accept-Encoding', 'access-control-allow-methods': 'GET,POST' },
      new: { vary: 'Accept-Encoding, Origin', 'access-control-allow-methods': 'POST,GET' },
    };
    assert.equal(judgeCase(reordered, listed).length, 2);
    assert.equal(judgeCase(reordered).length, 0);
    // the four of before stay text when the config lists nothing
    assert.deepEqual(cfgOf().normalise.rawHeaders, ['content-type', 'www-authenticate', 'allow', 'location']);
  });
  it('allow is a method set when the config lists names without it, text when it lists it or lists nothing', () => {
    const c = { id: 'a', what: 'a', old: { allow: 'POST, GET' }, new: { allow: 'GET,POST' }, status: 405 };
    assert.equal(judgeCase(c, cfgOf({ headers: ['content-type', 'location'] })).length, 0);
    assert.equal(judgeCase(c, cfgOf({ headers: ['allow'] })).length, 1);
    assert.equal(judgeCase(c).length, 1);
  });
  it('a header added by the config is compared as text', () => {
    const c = cfgOf({ headers: ['x-action-redirect'] });
    const f = judgeCase({ id: 'x', what: 'x', old: { 'x-action-redirect': '/a;push' }, new: {} }, c);
    assert.ok(f[0].id.endsWith(':header:x-action-redirect'), f[0].id);
  });
  it('every behaviour header is decided once, and none is also listed as not behaviour', () => {
    const names = BEHAVIOUR_HEADERS.map((h) => h.name);
    assert.equal(new Set(names).size, names.length);
    for (const n of names) assert.ok(!(n in NOT_BEHAVIOUR), n);
    for (const n of Object.keys(NOT_BEHAVIOUR)) assert.ok(!DEFAULT_HEADERS.includes(n), n);
  });
  it('lost CORS and browser protections are medium, the rest low', () => {
    const sev = (id: string) => judgeCase(PLANTED.find((p) => p.id === id) as HeaderCase)[0].severity;
    assert.equal(sev('cors-origin-dropped'), 'medium');
    assert.equal(sev('nosniff-dropped'), 'medium');
    assert.equal(sev('cache-control-dropped'), 'low');
  });
});

describe('header canonical forms', () => {
  it('content-type parameters', () => {
    assert.equal(contentTypeParams('application/json; charset=utf-8'), 'charset=utf-8');
    assert.equal(contentTypeParams('application/json'), '');
    assert.equal(contentTypeParams('application/json; charset=iso-8859-1'), 'charset=iso-8859-1');
    assert.equal(contentTypeParams('text/html; charset=UTF-8'), 'charset=utf-8');
    assert.equal(contentTypeParams('multipart/form-data; boundary=x'), '');
    assert.equal(contentTypeParams('application/vnd.api+json; version="2"'), 'version=2');
  });
  it('cache-control', () => {
    assert.equal(canonCacheControl('Private, max-age="0", no-cache'), 'max-age=0, no-cache, private');
  });
  it('relative dates', () => {
    const d = 'Thu, 18 Dec 2026 10:00:00 GMT';
    assert.equal(canonRelativeDate('Thu, 18 Dec 2026 10:01:00 GMT', { date: d }), 'date:+1min');
    assert.equal(canonRelativeDate('Thu, 18 Dec 2026 09:00:00 GMT', { date: d }), 'expired');
    assert.equal(canonRelativeDate('0', { date: d }), 'expired');
    assert.equal(canonRelativeDate('Thu, 18 Dec 2026 10:01:00 GMT', {}), 'date');
  });
  it('cookie lifetimes', () => {
    const d = 'Thu, 18 Dec 2026 10:00:00 GMT';
    assert.equal(cookieShape('a=1; Max-Age=3600')?.attrs, 'Max-Age=3600');
    assert.equal(cookieShape('a=1; Max-Age=0')?.attrs, 'Max-Age=0');
    assert.equal(cookieShape('a=1; Expires=Thu, 01 Jan 1970 00:00:00 GMT', d)?.attrs, 'Expires=epoch');
    assert.equal(cookieShape('a=1; Expires=Fri, 19 Dec 2026 10:00:00 GMT', d)?.attrs, 'Expires=+1440min');
    assert.equal(cookieShape('a=1; Expires=Fri, 19 Dec 2026 10:00:00 GMT')?.attrs, 'Expires');
  });
});

describe('committed conformance of the header comparison', () => {
  it('docs/trust/comparator-api-headers.{json,md} match a fresh run of the cases', () => {
    const root = path.resolve(import.meta.dirname, '../../..');
    const r = spawnSync(
      process.execPath,
      [path.join(root, 'scripts/trust/api-headers-conformance.mjs'), '--check'],
      {
        encoding: 'utf8',
      },
    );
    assert.equal(r.status, 0, r.stderr);
  });
});
