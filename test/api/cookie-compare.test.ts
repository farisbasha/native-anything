import assert from 'node:assert/strict';
import os from 'node:os';
import { describe, it } from 'node:test';
import { cookieShape, diffCookies } from '../../src/modes/api/compare/cookies.js';
import { compareExchanges } from '../../src/modes/api/compare/response.js';
import { parseApiConfig } from '../../src/modes/api/config.js';
import type { Exchange } from '../../src/modes/api/types.js';

const ex = (setCookies: string[]): Exchange => ({
  id: 'auth/login',
  side: 'old',
  run: 'old',
  method: 'POST',
  path: '/api/auth/callback/credentials',
  reqHeaders: {},
  status: 200,
  headers: { 'content-type': 'application/json' },
  setCookies,
  bodyText: '',
  json: { url: 'x' },
  ms: 1,
  unresolved: [],
  captured: {},
});
const cfg = (cookies?: boolean) =>
  parseApiConfig(
    {
      old: { name: 'nextjs', baseUrl: 'http://a:1' },
      new: { name: 'express', baseUrl: 'http://b:2' },
      corpus: [{ kind: 'bruno', path: 'x' }],
      ...(cookies === undefined ? {} : { normalise: { cookies } }),
    },
    os.tmpdir(),
  );
const cmp = (o: string[], n: string[], cookies?: boolean) =>
  compareExchanges(ex(o), ex(n), {
    cfg: cfg(cookies),
    oldName: 'nextjs',
    newName: 'express',
    oldCaptured: { list: [] },
    newCaptured: { list: [] },
  }).filter((f) => f.category === 'cookie');

const SESSION = 'sess=AAA; Path=/; Expires=Wed, 21 Oct 2026 07:28:00 GMT; HttpOnly; SameSite=Lax';

describe('Set-Cookie comparison (normalise.cookies)', () => {
  it('reduces a cookie to its name and an order-independent attribute set', () => {
    assert.deepEqual(cookieShape('a=1; samesite=Lax; HttpOnly; path=/; Max-Age=3600; Domain=.Example.com'), {
      name: 'a',
      attrs: 'HttpOnly; SameSite=lax; Path=/; Domain=example.com; Max-Age=3600',
    });
    assert.equal(
      cookieShape('b=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT')?.attrs,
      'Max-Age=0; Expires=epoch',
    );
    assert.equal(cookieShape('novalue'), undefined);
  });

  it('treats SameSite=Lax and SameSite=lax, and attribute names in any case, as equal', () => {
    assert.deepEqual(
      cmp(['a=1; Path=/; SameSite=Lax; HttpOnly'], ['a=2; path=/; samesite=lax; httponly'], true),
      [],
    );
  });

  it('is on by default; `normalise.cookies: false` switches it off', () => {
    assert.equal(cfg().normalise.cookies, true);
    assert.equal(cmp([SESSION], ['sess=B; Path=/'], undefined).length, 1);
    assert.deepEqual(cmp([SESSION], ['sess=B; Path=/'], false), []);
  });

  it('ignores values and dates: the same cookie with another value and expiry is equal', () => {
    const n = 'sess=ZZZ; Path=/; Expires=Fri, 01 Jan 2027 00:00:00 GMT; SameSite=Lax; HttpOnly';
    assert.deepEqual(cmp([SESSION], [n], true), []);
  });

  it('flags a dropped HttpOnly as high and names the lost attribute', () => {
    const f = cmp([SESSION], ['sess=AAA; Path=/; Expires=Wed, 21 Oct 2026 07:28:00 GMT; SameSite=Lax'], true);
    assert.equal(f.length, 1);
    assert.equal(f[0].severity, 'high');
    assert.match(f[0].summary, /cookie sess attributes differ/);
    assert.match(f[0].fixHint ?? '', /missing: HttpOnly/);
  });

  it('flags a changed SameSite, Path, Domain, a Max-Age that appears, and a cookie that is missing or extra', () => {
    assert.equal(cmp([SESSION], [SESSION.replace('Lax', 'Strict')], true)[0].severity, 'high');
    assert.equal(cmp([SESSION], [SESSION.replace('Path=/', 'Path=/api')], true).length, 1);
    assert.equal(cmp([SESSION], [`${SESSION}; Domain=x.test`], true)[0].severity, 'medium');
    assert.equal(cmp([SESSION], [`${SESSION}; Max-Age=60`], true).length, 1);
    assert.match(cmp([SESSION], [], true)[0].summary, /does not set cookie sess/);
    assert.match(cmp([], [SESSION], true)[0].summary, /sets cookie sess/);
  });

  it('compares repeated cookies of one response as a sequence (set, then delete)', () => {
    const del = 'sess=; Max-Age=0; Path=/';
    assert.deepEqual(cmp([SESSION, del], [SESSION, del], true), []);
    assert.equal(cmp([SESSION, del], [SESSION], true).length, 1);
    assert.equal(diffCookies([SESSION], [SESSION])[0], undefined);
  });
});
