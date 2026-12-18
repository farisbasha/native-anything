import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

// No database is reached: every request below is answered before a query (csrf, providers, a POST NextAuth rejects).
process.env.NEXTAUTH_SECRET = 'rwa-test-secret-not-a-secret';
process.env.NEXTAUTH_URL = 'http://app.rwa.test';
process.env.POSTGRES_PRISMA_URL ??= 'postgresql://rwa:rwa@127.0.0.1:1/rwa';
const { createApp } = await import('../src/app.js');
const { nextAuthBody } = await import('../src/routes/auth.js');

const app = createApp();
const url = (path: string) => `http://app.rwa.test${path}`;

async function csrf(): Promise<{ token: string; cookie: string }> {
  const res = await app.request(url('/api/auth/csrf'));
  const cookie = res.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  return { token: ((await res.json()) as { csrfToken: string }).csrfToken, cookie };
}

describe('NextAuth answers, headers as next-auth 4.24 sends them from a route handler', () => {
  for (const path of ['/api/auth/csrf', '/api/auth/providers', '/api/auth/session']) {
    it(`${path}: content type exactly application/json, no Cache-Control`, async () => {
      const res = await app.request(url(path));
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('content-type'), 'application/json');
      assert.equal(res.headers.get('cache-control'), null);
    });
  }

  for (const [path, action] of [
    ['/api/auth/callback/credentials', 'signin'],
    ['/api/auth/signout', 'signout'],
  ]) {
    it(`POST ${path} with a form body sent as text/plain: 302 to ?csrf=true, no session cookie`, async () => {
      const { token, cookie } = await csrf();
      const res = await app.request(url(path), {
        method: 'POST',
        headers: { 'content-type': 'text/plain', cookie },
        body: `csrfToken=${token}&email=alice%40x.com&password=secret123&json=true`,
      });
      assert.equal(res.status, 302);
      assert.equal(res.headers.get('location'), `http://app.rwa.test/api/auth/${action}?csrf=true`);
      assert.ok(!res.headers.getSetCookie().some((c) => c.startsWith('next-auth.session-token=')));
    });
  }
});

describe('nextAuthBody (getBody of next-auth 4.24)', () => {
  const req = (type: string | undefined, body: string, method = 'POST') =>
    new Request('http://app.rwa.test/x', {
      method,
      headers: type ? { 'content-type': type } : {},
      ...(method === 'GET' ? {} : { body }),
    });
  it('parses JSON and forms by content type, nothing else', async () => {
    assert.deepEqual(await nextAuthBody(req('application/json', '{"csrfToken":"t"}')), { csrfToken: 't' });
    assert.deepEqual(await nextAuthBody(req('application/x-www-form-urlencoded; charset=UTF-8', 'a=1&b=2')), { a: '1', b: '2' });
    assert.equal(await nextAuthBody(req('text/plain', 'a=1')), undefined);
    assert.equal(await nextAuthBody(req('application/x-www-form-urlencoded', 'a=1', 'GET')), undefined);
  });
  it('throws on bad JSON, as req.json() does', async () => {
    await assert.rejects(() => nextAuthBody(req('application/json', '{')));
  });
});
