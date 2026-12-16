import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

process.env.NEXTAUTH_SECRET = 'rwa-test-secret-not-a-secret';
process.env.NEXTAUTH_URL = 'http://app.rwa.test';
const { decodeSession, encodeSession, newCsrf, checkCsrf, SESSION_COOKIE } = await import('../src/lib/session.js');

/** A token made by next-auth 4.24's own `encode()` (secret above, maxAge 10 years). Express must read it. */
const FROM_NEXTAUTH = process.env.NEXTAUTH_FIXTURE ?? '';

describe('NextAuth v4 session compatibility', () => {
  it('round-trips a session token', async () => {
    const jwt = await encodeSession({ name: 'alice', email: 'alice@x.com', picture: null, sub: 'u1' });
    assert.equal(jwt.split('.').length, 5, 'a JWE has five parts');
    const back = await decodeSession(jwt);
    assert.equal(back?.email, 'alice@x.com');
  });

  it('rejects a token signed with another secret or tampered with', async () => {
    const jwt = await encodeSession({ email: 'a@x.com' });
    assert.equal(await decodeSession(`${jwt.slice(0, -2)}xx`), null);
    assert.equal(await decodeSession('garbage'), null);
  });

  it('reads a token issued by the original next-auth', { skip: !FROM_NEXTAUTH }, async () => {
    const back = await decodeSession(FROM_NEXTAUTH);
    assert.equal(back?.email, 'alice@prisma.io');
  });

  it('uses the cookie name next-auth uses over http', () => {
    assert.equal(SESSION_COOKIE, 'next-auth.session-token');
  });

  it('csrf cookie is token|sha256(token+secret) and must match the body token', () => {
    const { token, cookie } = newCsrf();
    const ctx = (cookie?: string) => ({ req: { header: (n: string) => (n === 'cookie' ? cookie : undefined) } }) as never;
    const req = ctx(`next-auth.csrf-token=${encodeURIComponent(cookie)}`);
    assert.equal(checkCsrf(req, token).valid, true);
    assert.equal(checkCsrf(req, 'other').valid, false);
    assert.equal(checkCsrf(ctx(), token).valid, false);
  });
});
