import bcrypt from 'bcrypt';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../lib/prisma.js';
import {
  CALLBACK_COOKIE,
  checkCsrf,
  clearSessionCookie,
  SESSION_COOKIE,
  encodeSession,
  newCsrf,
  readCookie,
  sessionFromRequest,
  setCallbackCookie,
  setCsrfCookie,
  setSessionCookie,
} from '../lib/session.js';

/**
 * The part of NextAuth v4 (`app/api/auth/[...nextauth]`) this app uses: the credentials provider with JWT
 * sessions. Routes: GET csrf, GET session, GET providers, POST callback/credentials, POST signout.
 * Not reproduced: the built-in HTML pages (signin, signout, error, verify-request), other providers, adapters
 * (the Prisma adapter is configured in the original but unused with a credentials provider and JWT sessions).
 */
const BASE = process.env.NEXTAUTH_URL ?? '';

type Req = FastifyRequest;
type Res = FastifyReply;
const noStore = (reply: Res) => reply.header('cache-control', 'no-store, max-age=0');

/** NextAuth sets the csrf cookie on any auth request that arrives without a valid one. */
function ensureCsrf(req: Req, reply: Res): string {
  const existing = checkCsrf(req, undefined).token;
  if (existing) return existing;
  const fresh = newCsrf();
  setCsrfCookie(reply, fresh.cookie);
  return fresh.token;
}

/** NextAuth's init() also sets the callback-url cookie whenever the request does not carry it (or carries another value). */
function ensureCallback(req: Req, reply: Res, requested?: string): void {
  const wanted = requested || readCookie(req, CALLBACK_COOKIE) || BASE;
  if (readCookie(req, CALLBACK_COOKIE) !== wanted) setCallbackCookie(reply, wanted);
}

/** A redirect with no body and no content type, like the original (Express's reply.redirect adds a text body). */
const redirectTo = (reply: Res, url: string) => void reply.code(302).header('location', url).send();
const jsonUrl = (reply: Res, status: number, url: string) =>
  void reply.code(status).type('application/json').send(JSON.stringify({ url }));

export async function auth(app: FastifyInstance): Promise<void> {
app.get('/api/auth/csrf', (req, reply) => {
    const token = ensureCsrf(req, reply);
    ensureCallback(req, reply);
    noStore(reply);
    reply.type('application/json').send(JSON.stringify({ csrfToken: token }));
});

app.get('/api/auth/session', async (req, reply) => {
    const session = await sessionFromRequest(req);
    ensureCsrf(req, reply);
    ensureCallback(req, reply);
    // NextAuth renews the session cookie on every read and clears one it cannot decode
    if (session) setSessionCookie(reply, await encodeSession(session));
    else if (readCookie(req, SESSION_COOKIE)) clearSessionCookie(reply);
    noStore(reply);
    const body = session
      ? {
          user: {
            ...(session.name ? { name: session.name } : {}),
            email: session.email ?? null,
            image: session.picture ?? null,
          },
          expires: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
        }
      : {};
    reply.type('application/json').send(JSON.stringify(body));
});

app.get('/api/auth/providers', (_req, reply) => {
    noStore(reply);
    reply.type('application/json').send(
      JSON.stringify({
        credentials: {
          id: 'credentials',
          name: 'credentials',
          type: 'credentials',
          signinUrl: `${BASE}/api/auth/signin/credentials`,
          callbackUrl: `${BASE}/api/auth/callback/credentials`,
        },
      }),
    );
});

const form = (req: Req): Record<string, string> =>
  Object.fromEntries(new URLSearchParams(typeof req.body === 'string' ? req.body : ''));

app.post('/api/auth/callback/credentials', async (req, reply) => {
    const body = form(req);
    const wantsJson = body.json === 'true';
    const callbackUrl = body.callbackUrl || readCookie(req, CALLBACK_COOKIE) || BASE;
    const csrf = checkCsrf(req, body.csrfToken);
    if (!csrf.token) ensureCsrf(req, reply);
    ensureCallback(req, reply, body.callbackUrl);
    if (!csrf.valid) {
      const url = `${BASE}/api/auth/signin?csrf=true`;
      return wantsJson ? jsonUrl(reply, 200, url) : redirectTo(reply, url);
    }

    // authorize() of the credentials provider in src/libs/auth.ts
    const { email, password } = body;
    let user = null;
    if (email && password) {
      const row = await prisma.user.findUnique({ where: { email } });
      if (row?.password && (await bcrypt.compare(password, row.password))) user = row;
    }
    if (!user) {
      // the custom `pages.signIn` is not used for this error: NextAuth sends credentials failures to its error route
      const url = `${BASE}/api/auth/error?error=CredentialsSignin&provider=credentials`;
      return wantsJson ? jsonUrl(reply, 401, url) : redirectTo(reply, url);
    }

    // default jwt callback: the credentials provider returned the Prisma user, which has no `name`
    const token = await encodeSession({ email: user.email, picture: user.image, sub: user.id });
    setSessionCookie(reply, token);
    wantsJson ? jsonUrl(reply, 200, callbackUrl) : redirectTo(reply, callbackUrl);
});

app.post('/api/auth/signout', (req, reply) => {
    const body = form(req);
    const wantsJson = body.json === 'true';
    const csrf = checkCsrf(req, body.csrfToken);
    if (!csrf.token) ensureCsrf(req, reply);
    ensureCallback(req, reply, body.callbackUrl);
    if (!csrf.valid) {
      const url = `${BASE}/api/auth/signout?csrf=true`;
      return wantsJson ? jsonUrl(reply, 200, url) : redirectTo(reply, url);
    }
    if (readCookie(req, SESSION_COOKIE)) clearSessionCookie(reply);
    const target = body.callbackUrl || BASE;
    wantsJson ? jsonUrl(reply, 200, target) : redirectTo(reply, target);
});
}
