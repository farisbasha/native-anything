---
when: phase=port|fix, mode=api, area=auth
level: should
check: review
evidence: examples/api-django-to-fastapi-babybuddy/port/app/auth.py
---
# Django sessions, CSRF and sign-in to FastAPI

A migration keeps users signed in: the port reads and writes Django's session rows and cookies. Sample: Baby Buddy
(`examples/api-django-to-fastapi-babybuddy`, `port/app/compat.py`), port log entries 8 and 14.

| id | Django | FastAPI port | Why |
|---|---|---|---|
| sess.01 | `SessionStore` (database) | `django_session` rows, key of 32 `[a-z0-9]`, data from `signing.dumps(salt="django.contrib.sessions.SessionStore", compress=True)` (HMAC-SHA256 with `SECRET_KEY`), `_auth_user_hash` from the password | Both sides then accept each other's cookies. |
| sess.02 | `login()` | a new session key, a new CSRF secret (`csrftoken` cookie), `last_login`, then a 302 to a safe `next` | Cookie attributes: `HttpOnly`, `Path=/`, `SameSite=Lax`, the Max-Age of the setting. |
| sess.03 | `CsrfViewMiddleware`, DRF `enforce_csrf` | double submit: the cookie secret against the form field or `X-CSRFToken` (32 or masked 64 characters); a DRF view says `CSRF Failed: <reason>` (403 JSON), a Django view Django's 403 page | Only session-authenticated API requests are checked; token requests are not. |
| sess.04 | `SessionMiddleware` and the project's own session middleware | save and set the cookie when the session changed; delete it when a cookie came in and the session is empty | Baby Buddy's `RollingSessionMiddleware` writes `session_refresh` on the first request after sign-in. |
| sess.05 | sign-in and sign-out signals (django-axes) | the access log row on sign-in, `logout_time` on sign-out | It is a table the operator reads. |
| sess.07 | DRF `SessionAuthentication.enforce_csrf` on a POST | parse the body before the CSRF check: a body that does not parse is DRF's 400 (or 415) even without a CSRF token; a form body's `csrfmiddlewaretoken` counts, a JSON body has none | `CsrfViewMiddleware` reads `request.POST`, which makes DRF parse. |
| sess.08 | Django views behind `CsrfViewMiddleware` (sign-in, sign-out) | check CSRF before the method: an unsafe method without a valid token is the 403 CSRF page, never 405 | The middleware runs before the view. |
| sess.06 | `PBKDF2PasswordHasher` | `pbkdf2_sha256$1000000$<salt>$<b64>`, unusable passwords `!` + 40 characters | Django 5.2's iteration count. |
| sess.09 | `never_cache` on the sign-in and sign-out views | `Expires: <now>` and `Cache-Control: max-age=0, no-cache, no-store, must-revalidate, private`; when the CSRF cookie is set, `Vary` starts with `Cookie` | `CsrfViewMiddleware` patches `Vary` before `LocaleMiddleware` does. |

Calibrated: Django 5.2.17, django-axes 7.1.
