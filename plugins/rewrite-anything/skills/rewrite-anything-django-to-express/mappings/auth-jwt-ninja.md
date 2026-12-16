# Auth: jwt-ninja sessions and Django password hashing

Two compatibility goals: a token issued by Django must keep working on Express, and a password hash written
by either side must verify on the other. Both are checked by unit tests with values produced by Django.

| Source | Target | Why |
|---|---|---|
| `jwt_ninja.cryptography.generate_jwt`: PyJWT HS256, header `{"alg":"HS256","typ":"JWT"}`, payload `{type, exp, user_id, session_id}` | `createHmac('sha256', SECRET)` over `base64url(header).base64url(payload)`, compact JSON in that key order | The token is a plain JWT. A token made by the port is byte-identical to PyJWT's. Keep the key order, or the same payload gives another token. |
| Signing key = `settings.SECRET_KEY` | `JWT_SECRET` set to the same value | Tokens issued before the cutover stay valid. |
| `JWT_ACCESS_TOKEN_EXPIRE_SECONDS` (jwt-ninja default 300) | `JWT_ACCESS_TOKEN_EXPIRE_SECONDS` | The `JWT_NINJA = {...}` dict in `settings.py` is not read by jwt-ninja 1.1.0 (it reads `JWT_*` settings and environment variables). Measure the expiry on OLD before you copy it. |
| `Session.create_session(user, ip_address="127.0.0.1")` on every `create_jwt_token` | Insert a `jwt_ninja_session` row per token: random 43 character id, `expired_at = now + 365*3600 s`, `data = '{}'` | Registration, login, `GET /user` and `PUT /user` each mint a session. A token is valid only while its session row exists and has not expired. |
| `decode_jwt` order: signature and header, then expiry, then payload shape | Same order | Wrong key and tampering are `invalid_token`, past `exp` is `expired_token`, bad claims are `invalid_payload_format`. All three end the same way (below). |
| `TokenAuth.__call__`: header `Token <t>` or `Bearer <t>` | Same two prefixes, case-sensitive, no `?token=` | `Authorization: token x` and `Basic x` are 401. A token in the query string is ignored. |
| `APIError` raised while authenticating a bad token, expired session or unknown user | HTML 500 on required-auth routes, anonymous on `pass_even` routes | No exception handler covers `APIError`, so Django answers its 500 page. OLD is the reference: copy it, list it in `MAPPING.md`, and fix it after the report is green. |
| `authenticate(email=..., password=...)` (ModelBackend) | Exact, case-sensitive email lookup, `is_active`, then `checkPassword` | Any failure is `401 {"errors": {"credentials": ["invalid"]}}`. |
| `pbkdf2_sha256$<iterations>$<22 char salt>$<base64 sha256>` (Django 5.2: 1,000,000 iterations) | `crypto.pbkdf2` with sha256, 32 bytes, standard base64 with padding | The same format on both sides. Read the iteration count from the stored hash, write the current one. |
| `set_password` on `PUT /user` | Hash with the same scheme | A hash written by the port is read by Django. |
| `USE_FAST_HASHER` (MD5, DEBUG only) | Do not port | Test settings only. |

## Calibrated

Django 5.2.1 (PBKDF2, 1,000,000 iterations), jwtninja 1.1.0, PyJWT 2.15. Evidence:
[jwt.ts](../../../examples/api-django-express/express/src/jwt.ts),
[password.ts](../../../examples/api-django-express/express/src/password.ts) and
[the tests](../../../examples/api-django-express/express/test/jwt.test.ts) that use a token and a hash made by
Django. Not ported: refresh tokens, session listing and the `/auth/*` router of jwt-ninja.
