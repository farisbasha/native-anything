---
when: phase=port|fix, mode=api, area=auth
level: must
check: G16
evidence: examples/api-django-to-axum/port/src/auth.rs
---
# Passwords, jwt-ninja tokens and TokenAuth

| id | Django | Axum | Why |
|---|---|---|---|
| auth.01 | `PBKDF2PasswordHasher`, 1,000,000 iterations, 22-character salt, `pbkdf2_sha256$<n>$<salt>$<base64>` | `pbkdf2_hmac::<Sha256>` with the iteration count read from the stored hash | Hashes stay valid both ways; a debug build is too slow for the corpus, run the local loop on a release build. |
| auth.02 | jwt-ninja: a `jwt_ninja_session` row per issued token, then an HS256 access token (`type`, `exp`, `user_id`, `session_id`) signed with the Django `SECRET_KEY` | the same row and claims; `GET /api/user` and `PUT /api/user` issue a new token and a new row | The named check `sessions` counts the rows; seeded defect `session-not-stored`. |
| auth.03 | `TokenAuth`: `Token <t>` or `Bearer <t>`, nothing else; no usable header on a required route is 401 `{"errors":{"token":["is missing"]}}`; a bad, expired or session-less token is jwt-ninja's `APIError`, which nothing handles | required: the 401, or Django's HTML 500 for a bad token; optional (`pass_even=True`): anonymous | 27 of the 29 recorded 500 pages are garbage-token probes (the other two: a negative `limit` and `offset`). |
| auth.04 | `list_articles` has no `auth=` | never read the token there: `favorited` and `following` are always false | A reader's token changes nothing in the list. |

Calibrated: jwtninja 1.1.0, PyJWT, Django 5.2.1.
