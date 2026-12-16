import bcrypt from 'bcrypt';
import { type Context, Hono } from 'hono';
import { prisma } from '../lib/prisma.js';
import {
  CALLBACK_COOKIE,
  checkCsrf,
  clearSessionCookie,
  SESSION_COOKIE,
  encodeSession,
  newCsrf,
  readCookie,
  sessionFromContext,
  setCallbackCookie,
  setCsrfCookie,
  setSessionCookie,
} from '../lib/session.js';

/**
 * The part of NextAuth v4 (`app/api/auth/[...nextauth]`) this app uses: credentials provider, JWT sessions.
 * Routes: GET csrf, GET session, GET providers, POST callback/credentials, POST signout. Not reproduced: the
 * built-in HTML pages (signin, signout, error), other providers, adapters.
 */
export const auth = new Hono();
const BASE = process.env.NEXTAUTH_URL ?? '';

/** NextAuth sets the csrf cookie on any auth request that arrives without a valid one. */
function ensureCsrf(c: Context): string {
  const existing = checkCsrf(c, undefined).token;
  if (existing) return existing;
  const fresh = newCsrf();
  setCsrfCookie(c, fresh.cookie);
  return fresh.token;
}

/** NextAuth's init() also sets the callback-url cookie whenever the request does not carry it (or carries another value). */
function ensureCallback(c: Context, requested?: string): void {
  const wanted = requested || readCookie(c, CALLBACK_COOKIE) || BASE;
  if (readCookie(c, CALLBACK_COOKIE) !== wanted) setCallbackCookie(c, wanted);
}

// c.redirect() builds a Response with a Location header and no body, which is what the original sends.
const urlReply = (c: Context, wantsJson: boolean, status: number, url: string) => {
  if (wantsJson) return c.json({ url }, status as 200 | 401);
  c.header('x-rwa-no-content-type', '1'); // dropped in server.ts: the Node adapter would add text/plain
  return c.redirect(url, 302);
};

const form = async (c: Context): Promise<Record<string, string>> =>
  Object.fromEntries(new URLSearchParams(await c.req.text()));

auth.get('/api/auth/csrf', (c) => {
  const token = ensureCsrf(c);
  ensureCallback(c);
  c.header('Cache-Control', 'no-store, max-age=0');
  return c.json({ csrfToken: token });
});

auth.get('/api/auth/session', async (c) => {
  const session = await sessionFromContext(c);
  ensureCsrf(c);
  ensureCallback(c);
  // NextAuth renews the session cookie on every read and clears one it cannot decode
  if (session) setSessionCookie(c, await encodeSession(session));
  else if (readCookie(c, SESSION_COOKIE)) clearSessionCookie(c);
  c.header('Cache-Control', 'no-store, max-age=0');
  if (!session) return c.json({});
  return c.json({
    user: { ...(session.name ? { name: session.name } : {}), email: session.email ?? null, image: session.picture ?? null },
    expires: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
  });
});

auth.get('/api/auth/providers', (c) => {
  c.header('Cache-Control', 'no-store, max-age=0');
  return c.json({
    credentials: {
      id: 'credentials',
      name: 'credentials',
      type: 'credentials',
      signinUrl: `${BASE}/api/auth/signin/credentials`,
      callbackUrl: `${BASE}/api/auth/callback/credentials`,
    },
  });
});

auth.post('/api/auth/callback/credentials', async (c) => {
  const body = await form(c);
  const wantsJson = body.json === 'true';
  const callbackUrl = body.callbackUrl || readCookie(c, CALLBACK_COOKIE) || BASE;
  const csrf = checkCsrf(c, body.csrfToken);
  if (!csrf.token) ensureCsrf(c);
  ensureCallback(c, body.callbackUrl);
  if (!csrf.valid) return urlReply(c, wantsJson, 200, `${BASE}/api/auth/signin?csrf=true`);

  // authorize() of the credentials provider in src/libs/auth.ts
  const { email, password } = body;
  let user = null;
  if (email && password) {
    const row = await prisma.user.findUnique({ where: { email } });
    if (row?.password && (await bcrypt.compare(password, row.password))) user = row;
  }
  if (!user) {
    // the custom `pages.signIn` is not used for this error: NextAuth sends credentials failures to its error route
    return urlReply(c, wantsJson, 401, `${BASE}/api/auth/error?error=CredentialsSignin&provider=credentials`);
  }
  // default jwt callback: the credentials provider returned the Prisma user, which has no `name`
  setSessionCookie(c, await encodeSession({ email: user.email, picture: user.image, sub: user.id }));
  return urlReply(c, wantsJson, 200, callbackUrl);
});

auth.post('/api/auth/signout', async (c) => {
  const body = await form(c);
  const wantsJson = body.json === 'true';
  const csrf = checkCsrf(c, body.csrfToken);
  if (!csrf.token) ensureCsrf(c);
  ensureCallback(c, body.callbackUrl);
  if (!csrf.valid) return urlReply(c, wantsJson, 200, `${BASE}/api/auth/signout?csrf=true`);
  if (readCookie(c, SESSION_COOKIE)) clearSessionCookie(c);
  return urlReply(c, wantsJson, 200, body.callbackUrl || BASE);
});
