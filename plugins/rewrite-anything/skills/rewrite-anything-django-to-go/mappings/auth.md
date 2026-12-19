---
when: phase=port|fix, mode=api, area=auth
level: must
check: G16
evidence: examples/api-django-to-go/port/src/auth.go
---
# Passwords, jwt-ninja tokens and TokenAuth in Go

| id | Django | Go | Why |
|---|---|---|---|
| auth.01 | `PBKDF2PasswordHasher` (Django 5.2.1 `django/contrib/auth/hashers.py`): `iterations = 1_000_000`, a salt of `ceil(128 / log2(62))` = 22 characters from `[a-zA-Z0-9]`, `pbkdf2_sha256$<n>$<salt>$<base64>` | `crypto/pbkdf2.Key(sha256.New, ...)` of the standard library (Go 1.24+); the iteration count of a stored hash is read from it | The users table compares the hasher and the count: Django 4.2's 600,000 is a finding (planted defect `pbkdf2-600000`). |
| auth.02 | jwt-ninja: a `jwt_ninja_session` row per issued token, then an HS256 token with `user_id`, `type`, `exp`, `session_id`, signed with Django's `SECRET_KEY`; `GET` and `PUT /api/user` issue a new one | the same row, then `golang-jwt/jwt/v5` with `SigningMethodHS256`; the rig passes `SECRET_KEY` as `JWT_SECRET` | The named check `sessions` counts the rows (planted defect `session-not-stored`). |
| auth.03 | `TokenAuth`: `Token <t>` or `Bearer <t>`, case-sensitive; on a required route no usable header is 401 `{"errors":{"token":["is missing"]}}` and a bad, expired or session-less token is jwt-ninja's unhandled `APIError` (HTML 500); on a `pass_even` route any failure is anonymous | parse with `jwt.Parse(..., jwt.WithValidMethods([]string{"HS256"}), jwt.WithExpirationRequired())`, then check the session row and an active user; map a failure to the 500 page (required) or to no user (optional), never to 401 | A JWT middleware's usual 401 for a bad token is a difference on both kinds of route (planted defects `jwt-error-required-401`, `jwt-error-optional-401`). |
| auth.04 | `list_articles` has no `auth=` | never read the token there: `favorited` and `following` are always false | A reader's token changes nothing in the list. |

Not covered: PyJWT decodes a segment with Python's `base64.urlsafe_b64decode` after padding it (PyJWT 2.10.1
`jwt/utils.py`, `base64url_decode`), which drops characters outside the alphabet; golang-jwt refuses them. The corpus
sends only well-formed tokens and the `abc.def.ghi` probe, which both refuse. The session row's columns and lifetime
are the Axum port's (`examples/api-django-to-axum/port/src/auth.rs`), matched by the named check `sessions` in both
proofs; jwt-ninja's own source was not opened.

Calibrated: jwtninja 1.1.0, PyJWT, Django 5.2.1, golang-jwt 5.4.0, Go 1.26.
