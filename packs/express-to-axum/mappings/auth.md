---
when: phase=port|fix, mode=api, area=auth
level: must
check: G16
evidence: examples/api-express-to-axum/port/src/jwt.rs
---
# Auth: verifyToken, jsonwebtoken and bcrypt

| id | Express | Axum | Why |
|---|---|---|---|
| auth.01 | `verifyToken` route middleware | a `FromRequestParts` extractor returning `Option<user>`; no header or an empty one is `None` and the handler answers 401 | The original checks login in the handler, after the lookup in some routes. |
| auth.02 | `headers.authorization.split(" ")[1]` | the second space-separated word, whatever the scheme; none is 500 `Token missing or malformed` | The original accepts `Bearer` as well as `Token` (probes `auth-wrong-scheme`; seeded defect `token-scheme-required`). |
| auth.03 | `jwt.verify(token, key)` | HMAC with `hmac` and `sha2`, the checks in jsonwebtoken's order: three parts (`jwt malformed`), the jws pattern and header (`invalid token`), signature present, algorithm in HS256/384/512, signature (`invalid signature`), `nbf`, `exp` | The `jsonwebtoken` crate fails other checks first and names errors its own way; `abc.def.ghi` must answer `invalid token` (28 requests). |
| auth.04 | `jwt.sign({ username, email }, key)` | header `{"alg":"HS256","typ":"JWT"}`, undefined keys dropped, `iat` last | Login signs the request's user, so its token has no `username`. Tokens are masked in the comparison but must verify on their own side. |
| auth.05 | `bcrypt.hash(pw, 10)`, `bcrypt.compare` | the `bcrypt` crate with cost 10 (`$2b$`, verifies node's hashes); node's argument checks first | `PUT /api/user` without a password answers 500 `data and salt arguments required` (17 requests). Seeded defect `password-guard-fixed`. |
| auth.06 | `User.findOne({ attributes: { exclude: ["email"] }, where: { email } })` | the same query; no row is 404 `User not found ` | `GET /api/user` answers the token's email, not the row's. |

Calibrated: jsonwebtoken 9.0.3, bcrypt 6 (node), bcrypt 0.17 (crate).
