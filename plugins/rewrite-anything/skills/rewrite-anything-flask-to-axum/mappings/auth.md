---
when: phase=port|fix, mode=api, area=auth
level: must
check: G16
evidence: examples/api-flask-to-axum/port/src/jwt.rs
---
# flask-jwt-extended 3, PyJWT 1 and Flask-Bcrypt in Rust

| id | Flask | Axum | Why |
|---|---|---|---|
| auth.01 | `_decode_jwt_from_headers`: split on `,\s*`, keep the first field whose first word is `Token`, two words exactly | the same; a blank field is the 500 page (`s.split()[0]`), a missing header 401 `Missing Authorization Header`, anything else 422 `Bad Authorization header. Expected value 'Token <JWT>'` | `Bearer` is refused (35 `auth-wrong-scheme` probes answer 422; seeded defect `bearer-accepted`). |
| auth.02 | PyJWT `_load`: segments, header base64, header UTF-8 and JSON, payload and signature padding, then alg, signature, claims | the same order and texts; base64 as `binascii.a2b_base64` in non-strict mode (skips unknown characters) | `abc.def.ghi` answers 422 `Invalid header string: 'utf-8' codec can't decode byte 0xb7 in position 1: invalid start byte` (37 probes). |
| auth.03 | `jwt_optional` ignores a missing or malformed header, but not a bad token | `Missing` and `BadHeader` are anonymous; every other token error answers as in `jwt_required` | A garbage token on `GET /api/articles` is 422, not a list. |
| auth.04 | `user_loader` returns `None`: 401 `Error loading the user <identity>`; a token without `jti` is accepted | copy the library's text and checks, not another port's | The FastAPI port of this original says `user_loader returned None ...` and refuses a missing `jti`; the corpus reaches neither (PORT-LOG entry 3). |
| auth.05 | `BCRYPT_LOG_ROUNDS = 13`, prefix `$2b$` | `bcrypt::hash_with_result(pw, 13)` with `Version::TwoB`; stored as a BLOB | The proof compares the cost (seeded defect `bcrypt-cost-10`). |
| auth.06 | bcrypt 5 raises for a password over 72 bytes; a NULL stored hash raises | both are the 500 page; check the length before hashing or verifying | The `bcrypt` crate truncates silently instead (PORT-LOG entry 7). |
| auth.07 | `GET /api/user` echoes `Authorization.split('Token ')[1]`; `PUT /api/user` answers `"token": ""` | the same | Not a token the port issued: the header's text. |

Calibrated: flask-jwt-extended 3.24.1, PyJWT 1.7.1, bcrypt 5 (Python), bcrypt 0.17 (crate).
