---
when: phase=port|fix, mode=api|web, area=auth
level: must
check: rwa prove api
evidence: examples/api-nextjs-to-laravel/port/app/Support/Session.php
---
# Sessions, cookies and CSRF

| id | Next.js | Laravel | Why |
|---|---|---|---|
| auth.01 | a JWT (HS256, `jose`) in the cookie `session`, secret `AUTH_SECRET` | read and write the same token with the same secret (examples/api-nextjs-to-laravel/port/app/Support/Jwt.php); no Laravel session, no `EncryptCookies` on it | people stay signed in across the switch, and either application can run during the move |
| auth.02 | no CSRF token; Next.js aborts a server action whose `Origin` host is not the `Host` (15.6: 500, a Flight error row and no result, read as `null`); no `Origin` passes | the same rule as a middleware (examples/api-nextjs-to-laravel/port/app/Http/Middleware/SameOrigin.php); Laravel's token CSRF and its `XSRF-TOKEN` cookie are not used | a token check answers 419 to every request the original accepts, and the extra cookies show up in the Set-Cookie comparison |
| auth.03 | `bcryptjs` hashes `$2b$10$...` | `password_verify` to check; write new hashes with the `$2b$` prefix | Laravel's `Hash::check` (algorithm check on) refuses `$2b$`: `password_get_info` says `unknown` (PHP 8.3, **calibrated**) |
| auth.04 | `cookies().set` writes `Path=/; Expires=...; Secure; HttpOnly; SameSite=lax` and no `Max-Age` | a Symfony `Cookie` subclass whose `__toString` returns the exact line (examples/api-nextjs-to-laravel/port/app/Support/RawCookie.php) | Symfony re-serialises every `Set-Cookie` and adds `Max-Age`; the comparison counts it as an attribute |
| auth.05 | `cookies().delete('session')` writes `session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT` | the same line (`auth.04`) | Laravel's `Cookie::forget` writes another expiry and `Max-Age=0` |
| auth.06 | the middleware re-signs the cookie on every page `GET` and deletes one that does not verify, but on a protected path it returns a new redirect, so the deletion is lost | the same, including the lost deletion: no `Set-Cookie` on that redirect; never on `/api` (`routing.08`) | the API proof reports a `Set-Cookie` the original does not send |
| auth.07 | `getUser()` checks the `expires` claim and `deletedAt` | the same checks in one helper used by pages, actions and handlers | a soft-deleted user must be signed out at once on both sides |
