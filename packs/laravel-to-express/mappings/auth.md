---
when: phase=port|fix, mode=api, area=auth
level: should
check: review
evidence: examples/api-laravel-express/express/src/jwt.ts
---
# Auth: guards, tokens and policies

| id | Laravel | Express | Why |
|---|---|---|---|
| auth.01 | Custom guard `JwtGuard` reading `Authorization: Token <t>`, then `?token=`, then input `token` | A function `currentUser(req)` with the same three sources | Public routes still show `favorited` and `following` for a signed-in caller. Keep the same lookup everywhere. |
| auth.02 | Token = `base64(header).base64(payload).base64(hex hmac-sha256)` signed with the raw `APP_KEY` string | Issue and verify the same format with `node:crypto` | Old tokens keep working after the cutover, so nobody is logged out. Verify with a token the old app produced. |
| auth.03 | `Hash::make` (bcrypt, cost from `BCRYPT_ROUNDS`) | `bcryptjs` with the same cost; read `$2y$` as `$2a$` | Existing hashes verify. The database diff compares the cost, never the hash. |
| auth.04 | `Auth::attempt` | Look up by email (case as the old database compares it), then `bcrypt.compare` | Wrong email and wrong password give the same 422 message. |
| auth.05 | `auth:api` failing | 401 `{"message": "Unauthenticated."}` | Without `Accept: application/json` Laravel tried to redirect to a login route that did not exist and answered 500. Decide whether to copy that; the sample port did not (waiver `json-only`). |
| auth.06 | `Gate`/`Policy` + `authorize()` | An explicit check after the lookup, 403 `{"message": "This action is unauthorized."}` | Order: validation, lookup, policy. |
| auth.07 | Token claims and `iat` | Copy the claims the validator reads (`sub`, `exp`) | The sample generator wrote `iat` equal to `exp` by mutating a date object. Nothing reads it; do not port the bug. |

Evidence: [token code](../../../examples/api-laravel-express/express/src/jwt.ts),
[guard](../../../examples/api-laravel-express/express/src/http/auth.ts),
[access matrix in the parity report](../../../examples/api-laravel-express/results/laravel-vs-express/report.html).
