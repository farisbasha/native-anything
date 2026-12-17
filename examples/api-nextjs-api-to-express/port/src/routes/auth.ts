import bcrypt from 'bcrypt';
import { Router } from 'express';
import { h } from '../lib/http.js';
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
export const auth = Router();
const BASE = process.env.NEXTAUTH_URL ?? '';

type Req = import('express').Request;
type Res = import('express').Response;
const noStore = (res: Res) => res.setHeader('Cache-Control', 'no-store, max-age=0');

/** NextAuth sets the csrf cookie on any auth request that arrives without a valid one. */
function ensureCsrf(req: Req, res: Res): string {
  const existing = checkCsrf(req, undefined).token;
  if (existing) return existing;
  const fresh = newCsrf();
  setCsrfCookie(res, fresh.cookie);
  return fresh.token;
}

/** NextAuth's init() also sets the callback-url cookie whenever the request does not carry it (or carries another value). */
function ensureCallback(req: Req, res: Res, requested?: string): void {
  const wanted = requested || readCookie(req, CALLBACK_COOKIE) || BASE;
  if (readCookie(req, CALLBACK_COOKIE) !== wanted) setCallbackCookie(res, wanted);
}

/** A redirect with no body and no content type, like the original (Express's res.redirect adds a text body). */
const redirectTo = (res: Res, url: string) => void res.status(302).set('Location', url).end();
const jsonUrl = (res: Res, status: number, url: string) =>
  void res.status(status).type('application/json').send(JSON.stringify({ url }));

auth.get(
  '/api/auth/csrf',
  h((req, res) => {
    const token = ensureCsrf(req, res);
    ensureCallback(req, res);
    noStore(res);
    res.type('application/json').send(JSON.stringify({ csrfToken: token }));
  }),
);

auth.get(
  '/api/auth/session',
  h(async (req, res) => {
    const session = await sessionFromRequest(req);
    ensureCsrf(req, res);
    ensureCallback(req, res);
    // NextAuth renews the session cookie on every read and clears one it cannot decode
    if (session) setSessionCookie(res, await encodeSession(session));
    else if (readCookie(req, SESSION_COOKIE)) clearSessionCookie(res);
    noStore(res);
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
    res.type('application/json').send(JSON.stringify(body));
  }),
);

auth.get(
  '/api/auth/providers',
  h((_req, res) => {
    noStore(res);
    res.type('application/json').send(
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
  }),
);

const form = (req: import('express').Request): Record<string, string> =>
  Object.fromEntries(new URLSearchParams(typeof req.body === 'string' ? req.body : ''));

auth.post(
  '/api/auth/callback/credentials',
  h(async (req, res) => {
    const body = form(req);
    const wantsJson = body.json === 'true';
    const callbackUrl = body.callbackUrl || readCookie(req, CALLBACK_COOKIE) || BASE;
    const csrf = checkCsrf(req, body.csrfToken);
    if (!csrf.token) ensureCsrf(req, res);
    ensureCallback(req, res, body.callbackUrl);
    if (!csrf.valid) {
      const url = `${BASE}/api/auth/signin?csrf=true`;
      return wantsJson ? jsonUrl(res, 200, url) : redirectTo(res, url);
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
      return wantsJson ? jsonUrl(res, 401, url) : redirectTo(res, url);
    }

    // default jwt callback: the credentials provider returned the Prisma user, which has no `name`
    const token = await encodeSession({ email: user.email, picture: user.image, sub: user.id });
    setSessionCookie(res, token);
    wantsJson ? jsonUrl(res, 200, callbackUrl) : redirectTo(res, callbackUrl);
  }),
);

auth.post(
  '/api/auth/signout',
  h((req, res) => {
    const body = form(req);
    const wantsJson = body.json === 'true';
    const csrf = checkCsrf(req, body.csrfToken);
    if (!csrf.token) ensureCsrf(req, res);
    ensureCallback(req, res, body.callbackUrl);
    if (!csrf.valid) {
      const url = `${BASE}/api/auth/signout?csrf=true`;
      return wantsJson ? jsonUrl(res, 200, url) : redirectTo(res, url);
    }
    if (readCookie(req, SESSION_COOKIE)) clearSessionCookie(res);
    const target = body.callbackUrl || BASE;
    wantsJson ? jsonUrl(res, 200, target) : redirectTo(res, target);
  }),
);
