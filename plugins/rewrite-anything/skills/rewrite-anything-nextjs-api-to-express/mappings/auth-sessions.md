---
when: phase=port|fix, mode=api, area=auth
level: should
check: review
evidence: examples/api-nextjs-api-to-express/port/src/lib/session.ts
---
# Auth.js / NextAuth sessions

The sample uses NextAuth 4.24, a credentials provider and `session: { strategy: 'jwt' }`.
Three ways to port it; the pack's example uses the first.

| id | Option | What you do | When |
|---|---|---|---|
| auth.01 | **A. Same cookie, same secret** (used in the sample) | Read and write the JWE in the cookie `next-auth.session-token`, key = HKDF-SHA256 of `NEXTAUTH_SECRET` with info `NextAuth.js Generated Encryption Key`, `alg: dir`, `enc: A256GCM`, 30 days. About 70 lines with `jose` and `@panva/hkdf` (`examples/api-nextjs-api-to-express/port/src/lib/session.ts`). | You want a cutover without logging anyone out, or the old frontend keeps running next to the new API. |
| auth.02 | B. Auth.js on Express (`@auth/express`) | Mount `ExpressAuth` with the same provider config. | You use OAuth providers or many pages of the library. Auth.js v5 derives its key with another salt, so old v4 cookies stop working: plan a forced re-login. |
| auth.03 | C. Your own tokens (JWT in `Authorization`) | Issue and verify tokens yourself. | A mobile client that never uses cookies. The access matrix then checks the `Authorization` header instead of `Cookie`. |

## Details of option A that the proof run caught

| id | Behaviour of NextAuth 4.24 | Express | Evidence |
|---|---|---|---|
| auth.04 | CSRF double submit: cookie `next-auth.csrf-token` is `token%7Csha256(token+secret)`, the form field `csrfToken` must equal `token` | `lib/session.ts` `newCsrf` / `checkCsrf` | proven |
| auth.05 | Every auth request (`csrf`, `session`, `callback/credentials`, `signout`, not `providers`) sets `next-auth.csrf-token` when no valid csrf cookie came in, and `next-auth.callback-url` (value = the `callbackUrl` field, else the cookie, else `NEXTAUTH_URL`, URL-encoded) when the request does not carry it | `ensureCsrf` and `ensureCallback` in `routes/auth.ts` | proven (the cookie comparison found that the first port set it only together with the csrf cookie) |
| auth.06 | Failed credentials: `json=true` answers **401** `{"url": "<base>/api/auth/error?error=CredentialsSignin&provider=credentials"}`; without `json` a 302 to the same URL. The custom `pages.signIn` is **not** used for this error. | `routes/auth.ts` | proven |
| auth.07 | Bad CSRF token: `json=true` answers 200 `{"url": "<base>/api/auth/signin?csrf=true"}`, form answers 302 | `routes/auth.ts` | proven |
| auth.08 | `GET /api/auth/session` returns `{}` when logged out and `{ user: { email, image }, expires }` when in. `name` is **absent** (not null) when the provider's `authorize()` returned a user without `name`. | Build `user` without the key | proven (first run: "adds field `user.name`") |
| auth.09 | The token holds what `authorize()` returned: here the Prisma user, so `email`, `picture` (from `image`), `sub` (from `id`) | `encodeSession({ email, picture, sub })` | proven |
| auth.10 | Sign out clears the cookie with `Max-Age=0` only when a session cookie came in, and answers `{ url }`. `GET /api/auth/session` renews a valid session cookie (new `Expires`) and clears one it cannot decode | `clearSessionCookie`, session branch of `routes/auth.ts` | proven |
| auth.11 | Cookie attributes `HttpOnly; SameSite=Lax; Path=/` (`Secure` and the `__Secure-` prefix when `NEXTAUTH_URL` is https) | `lib/session.ts` | proven with `normalise.cookies: true` (names and attribute sets compared, values and dates masked); the seeded-defect run catches a dropped `HttpOnly` |
| auth.14 | The App Router handler reads the POST body with `getBody()` (`next/utils.js`): JSON when the content type contains `application/json` (bad JSON throws, so an empty 500: read from the source, no request of the corpus sends it), a form when it contains `application/x-www-form-urlencoded`, **nothing** for any other or no content type. A form sent as `text/plain` therefore has no `csrfToken`: 302 to `<base>/api/auth/signin?csrf=true` (`signout?csrf=true` for sign out), no session cookie, no content type | `nextAuthBody(req)` in `lib/http.ts`, used by both POST routes; do not parse the body whatever its content type | next-auth 4.24.5 `next/utils.js` `getBody`; port test `test/auth-http.test.ts`; ledger run 50375750426 (no finding but `Vary` on these requests) (the 415 probe of #503 found it: 302 on Next.js, 200 with a session cookie on the first port) |
| auth.15 | No `Cache-Control` on any auth answer (`csrf`, `session`, `providers`, the POST redirects): `next/index.js` builds the `Response` from the core's headers, and the core sets none | Send none (the first port sent `no-store, max-age=0` on `csrf`, `session` and `providers`) | grep of next-auth 4.24.5 (no `Cache-Control` anywhere in `core/` or `next/`); port test `test/auth-http.test.ts`; ledger run 50375750426 (no finding but `Vary` on these requests) |

## Reading the session in handlers

| id | Next.js | Express |
|---|---|---|
| auth.12 | `getServerSession(authOptions)` then a database lookup by `session.user.email` | `getCurrentUser(req)` decrypts the cookie, looks the user up by email on every call (a deleted user is logged out at once, as in the original) |
| auth.13 | `getToken({ req })` in `middleware.ts` | Not needed in the API. Page guards (`/editor`, `/settings` redirect to `/login`) belong to the frontend. |

Never print the cookie, the secret or a password in reports. `rwa prove api` redacts `Set-Cookie`, `Cookie`
and form fields named password or token in the evidence it stores.
