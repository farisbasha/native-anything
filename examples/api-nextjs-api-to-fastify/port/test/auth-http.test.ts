import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';

// No database is reached: every request below is answered before a query (csrf, providers, a POST NextAuth rejects).
process.env.NEXTAUTH_SECRET = 'rwa-test-secret-not-a-secret';
process.env.NEXTAUTH_URL = 'http://app.rwa.test';
process.env.POSTGRES_PRISMA_URL ??= 'postgresql://rwa:rwa@127.0.0.1:1/rwa';
const { createApp } = await import('../src/app.js');
const { nextAuthBody } = await import('../src/lib/http.js');

const app = createApp();
after(() => app.close());

const setCookies = (h: Record<string, unknown>) => {
  const v = h['set-cookie'];
  return (Array.isArray(v) ? v : v ? [v] : []) as string[];
};

async function csrf(): Promise<{ token: string; cookie: string }> {
  const res = await app.inject({ method: 'GET', url: '/api/auth/csrf' });
  const cookie = setCookies(res.headers).map((c) => c.split(';')[0]).join('; ');
  return { token: (res.json() as { csrfToken: string }).csrfToken, cookie };
}

describe('NextAuth answers, headers as next-auth 4.24 sends them from a route handler', () => {
  for (const path of ['/api/auth/csrf', '/api/auth/providers', '/api/auth/session']) {
    it(`${path}: content type exactly application/json, no Cache-Control`, async () => {
      const res = await app.inject({ method: 'GET', url: path });
      assert.equal(res.statusCode, 200);
      assert.equal(res.headers['content-type'], 'application/json');
      assert.equal(res.headers['cache-control'], undefined);
    });
  }

  for (const [path, action] of [
    ['/api/auth/callback/credentials', 'signin'],
    ['/api/auth/signout', 'signout'],
  ]) {
    it(`POST ${path} with a form body sent as text/plain: 302 to ?csrf=true, no session cookie`, async () => {
      const { token, cookie } = await csrf();
      const res = await app.inject({
        method: 'POST',
        url: path,
        headers: { 'content-type': 'text/plain', cookie },
        payload: `csrfToken=${token}&email=alice%40x.com&password=secret123&json=true`,
      });
      assert.equal(res.statusCode, 302);
      assert.equal(res.headers.location, `http://app.rwa.test/api/auth/${action}?csrf=true`);
      assert.equal(res.headers['content-type'], undefined);
      assert.ok(!setCookies(res.headers).some((c) => c.startsWith('next-auth.session-token=')));
    });
  }
});

describe('nextAuthBody (getBody of next-auth 4.24)', () => {
  const req = (type: string | undefined, body: string, method = 'POST') =>
    ({ method, headers: type ? { 'content-type': type } : {}, body }) as unknown as Parameters<typeof nextAuthBody>[0];
  it('parses JSON and forms by content type, nothing else', () => {
    assert.deepEqual(nextAuthBody(req('application/json', '{"csrfToken":"t"}')), { csrfToken: 't' });
    assert.deepEqual(nextAuthBody(req('application/x-www-form-urlencoded; charset=UTF-8', 'a=1&b=2')), { a: '1', b: '2' });
    assert.equal(nextAuthBody(req('text/plain', 'a=1')), undefined);
    assert.equal(nextAuthBody(req(undefined, 'a=1')), undefined);
    assert.equal(nextAuthBody(req('application/x-www-form-urlencoded', 'a=1', 'GET')), undefined);
  });
  it('throws on bad JSON, as req.json() does', () => {
    assert.throws(() => nextAuthBody(req('application/json', '{')));
  });
});
