# Auth.js / NextAuth sessions

The sample uses NextAuth 4.24, a credentials provider and `session: { strategy: 'jwt' }`.
Three ways to port it; the pack's example uses the first.

| Option | What you do | When |
|---|---|---|
| **A. Same cookie, same secret** (used in the sample) | Read and write the JWE in the cookie `next-auth.session-token`, key = HKDF-SHA256 of `NEXTAUTH_SECRET` with info `NextAuth.js Generated Encryption Key`, `alg: dir`, `enc: A256GCM`, 30 days. About 70 lines with `jose` and `@panva/hkdf` (`examples/nextjs-realworld-hono/new/src/lib/session.ts`). | You want a cutover without logging anyone out, or the old frontend keeps running next to the new API. |
| B. Auth.js on Hono (`@hono/auth-js`, built on `@auth/core`) | Mount the middleware with the same provider config. | You use OAuth providers or many pages of the library. Auth.js v5 derives its key with another salt, so old v4 cookies stop working: plan a forced re-login. |
| C. Your own tokens (JWT in `Authorization`) | Issue and verify tokens yourself. | A mobile client that never uses cookies. The access matrix then checks the `Authorization` header instead of `Cookie`. |

## Details of option A that the parity run caught

| Behaviour of NextAuth 4.24 | Hono | Evidence |
|---|---|---|
| CSRF double submit: cookie `next-auth.csrf-token` is `token%7Csha256(token+secret)`, the form field `csrfToken` must equal `token` | `lib/session.ts` `newCsrf` / `checkCsrf` | proven |
| `GET /api/auth/csrf` also sets `next-auth.callback-url` (value = `NEXTAUTH_URL`, URL-encoded) when no valid csrf cookie came in; so does a failed `POST` | `ensureCsrf` in `routes/auth.ts` | proven (first run listed it as a difference) |
| Failed credentials: `json=true` answers **401** `{"url": "<base>/api/auth/error?error=CredentialsSignin&provider=credentials"}`; without `json` a 302 to the same URL. The custom `pages.signIn` is **not** used for this error. | `routes/auth.ts` | proven |
| Bad CSRF token: `json=true` answers 200 `{"url": "<base>/api/auth/signin?csrf=true"}`, form answers 302 | `routes/auth.ts` | proven |
| `GET /api/auth/session` returns `{}` when logged out and `{ user: { email, image }, expires }` when in. `name` is **absent** (not null) when the provider's `authorize()` returned a user without `name`. | Build `user` without the key | proven (first run: "adds field `user.name`") |
| The token holds what `authorize()` returned: here the Prisma user, so `email`, `picture` (from `image`), `sub` (from `id`) | `encodeSession({ email, picture, sub })` | proven |
| Sign out clears the cookie with `Max-Age=0` and answers `{ url }` | `clearSessionCookie` | proven |
| Cookie attributes `HttpOnly; SameSite=Lax; Path=/` (`Secure` and the `__Secure-` prefix when `NEXTAUTH_URL` is https) | `lib/session.ts` | **not compared** by `rwa parity api` (headers outside the compared list). The seeded-defect run shows it is missed. Check by hand. |

## Reading the session in handlers

| Next.js | Hono |
|---|---|
| `getServerSession(authOptions)` then a database lookup by `session.user.email` | `getCurrentUser(req)` decrypts the cookie, looks the user up by email on every call (a deleted user is logged out at once, as in the original) |
| `getToken({ req })` in `middleware.ts` | Not needed in the API. Page guards (`/editor`, `/settings` redirect to `/login`) belong to the frontend. |

Never print the cookie, the secret or a password in reports. `rwa parity api` redacts `Set-Cookie`, `Cookie`
and form fields named password or token in the evidence it stores.
