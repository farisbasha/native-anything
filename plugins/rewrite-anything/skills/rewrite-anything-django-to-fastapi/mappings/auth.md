---
when: phase=port|fix, mode=api, area=auth
level: should
check: review
evidence: examples/api-django-to-fastapi/port/app/security.py
---
# jwt-ninja sessions and Django passwords to FastAPI

A token issued by Django must work on the port and a hash written by either side must verify on the other. Both are
unit tests with values made by Django (`tests/test_port.py`).

| id | Django | FastAPI | Why |
|---|---|---|---|
| auth.01 | `jwt_ninja.cryptography.generate_jwt` (PyJWT HS256) | `jwt.encode(claims, secret, algorithm="HS256")` with `type, exp, user_id, session_id` in that order | The same library gives byte-identical tokens. Keep the key order. |
| auth.02 | `decode_jwt(token, JWTPayload)` | `jwt.decode(..., options={"require": ["exp"]})`, then a `JWTPayload` model | Wrong key, tampering, expiry and bad claims all end in the same unhandled `APIError`. |
| auth.03 | `Session.create_session` on every token | insert a `jwt_ninja_session` row per token: 43 character id from `secrets.token_urlsafe(32)`, `data = '{}'` | Register, login, `GET /user` and `PUT /user` each mint a session; a token is valid only while its row exists. |
| auth.04 | `TokenAuth(pass_even=...)` | one function with an `optional` flag, wrapped by two dependencies | Header `Token <t>` or `Bearer <t>`, case-sensitive, no query-string token. |
| auth.05 | `APIError` from a bad token | HTML 500 on required routes, anonymous on optional ones; catch only your own error type | A database error while looking up the session must stay a 500 on optional routes too. |
| auth.06 | `HttpBearer` subclass on `GET /articles` is absent | no dependency at all | The route never reads `Authorization`, so `favorited` and `following` are always false. |
| auth.07 | `make_password` PBKDF2-SHA256, 1,000,000 iterations (Django 5.2) | `hashlib.pbkdf2_hmac`, 22 character salt, standard base64 | `pbkdf2_sha256$1000000$<salt>$<hash>`. Read the iteration count from the stored hash. |
| auth.08 | `check_password` | `hmac.compare_digest` on the recomputed hash | Anything with another algorithm or a broken format never matches. |
| auth.09 | `JWT_ACCESS_TOKEN_EXPIRE_SECONDS` | the same variable | jwt-ninja 1.1.0 ignores the `JWT_NINJA` dict of `settings.py`. Measure the expiry of a real token. |
| auth.10 | hashing blocks a request thread | declare handlers with `def`, not `async def` | FastAPI runs `def` handlers in a thread pool; a 1,000,000 round hash inside `async def` stalls the event loop. |

Calibrated: Django 5.2.1, jwtninja 1.1.0, PyJWT 2.15.1.
