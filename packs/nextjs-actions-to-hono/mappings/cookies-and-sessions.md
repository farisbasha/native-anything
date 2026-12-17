---
when: phase=port|fix, mode=api, area=auth
level: should
check: review
evidence: examples/api-nextjs-actions-to-hono/port/src/lib/auth.ts
---
# Cookies and sessions (better-auth)

| id | Original | Hono | Evidence (request id, report line) |
|---|---|---|---|
| cookie.01 | better-auth serves `/api/auth/*` through `toNextJsHandler(auth)` | Mount `auth.handler(request)` on `/api/auth/*` with the same options and secret | `auth/login-ann`: 200 on both |
| cookie.02 | Login is two calls: `email-otp/send-verification-otp`, then `sign-in/email-otp` | The same calls, nothing else | `auth/otp-ann`, `auth/login-ann` |
| cookie.03 | The session cookie is `taxhacker.session_token`: `HttpOnly; SameSite=Lax; Path=/; Max-Age=15552000`, plus `taxhacker.session_data` | Let better-auth set it. Compare the attribute set, not the value (the signature differs per run). | `auth/login-ann`; planted defects `cookie-not-httponly`, `cookie-samesite-strict` |
| cookie.04 | Next.js adds `x-forwarded-for`; better-auth stores it as the session's `ipAddress` and uses it for its rate limit | Add it from the socket (`getConnInfo`) when the request has none | `auth/login-ann`: the `sessions` table matches |
| cookie.05 | `proxy.ts` answers 307 `location: /enter` with body `/enter` when no session cookie is present | Do the same check before any action or file route | `anon/add-project`, `anon/export` |
| cookie.06 | A cookie that is present but invalid: an action answers 200 and `x-action-redirect: /enter;push`; a GET route answers 307 with an empty body | Throw a redirect signal from `getCurrentUser` and let the route wrapper turn it into that answer | `bad-cookie/add-project`, `bad-cookie/export` |
| cookie.07 | A response with no body and no content type | Use a body stream that closes at once. The Node adapter adds `text/plain` to a null or empty body. | first run: finding `response:bad-cookie/export:content-type` |
| cookie.08 | Sign out clears both cookies, and later requests with the old token are treated as signed out | The same handler | `auth/sign-out-ann`, `after-sign-out/add-project` |

The one-time code is stored in plain text in the `verification` table, so the rig reads it with SQL. The e-mail send is stubbed.
