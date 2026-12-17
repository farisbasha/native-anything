---
when: phase=port|fix, mode=api, area=auth
level: must
check: G16
evidence: examples/api-laravel-to-axum/port/src/jwt.rs
---
# The JWT guard and hashing in Rust

| id | Laravel | Axum | Why |
|---|---|---|---|
| auth.01 | `JwtGuard::getTokenForRequest`: `Authorization` starting with `Token `, else `?token=`, else the input `token`; PHP's `empty()` | the same order; `""` and `"0"` are no token | `Bearer` is anonymous on public routes and 401 on protected ones. |
| auth.02 | the token: standard padded base64 of the header and claims JSON, then of the hex HMAC-SHA256 with the raw `APP_KEY` string | issue and check the same format; `JWT_SECRET` is the original's `APP_KEY` | Tokens issued by the original stay valid after the cutover. |
| auth.03 | `Validator::validate` signs the re-encoded header and claims, then checks `alg`, `typ`, a non-zero `exp` and that the subject exists | the same checks; any failure is no user, never an error answer | A bad token is just anonymous: 401 `Unauthenticated.` on `auth:api` routes. |
| auth.04 | `Generator::token` sets `iat` after `addSeconds` mutated `$now`: `iat` equals `exp`; a new token in every `UserResource` | the same claims | Tokens are masked by the proof but decode the same. |
| auth.05 | `Hash::make`: bcrypt `$2y$`, `BCRYPT_ROUNDS` 10; `Auth::attempt`: the user by email, then `Hash::check` | `bcrypt` crate, `Version::TwoY`, cost 10 | The proof compares the cost (seeded defect `bcrypt-cost-12`). |
| auth.06 | a failed login is 422 `The given data was invalid.` with `errors.user` `These credentials do not match our records.` | the same body | `errors-auth/11` (seeded defect `login-failure-401`). |

Calibrated: Laravel 9.17, bcrypt 0.17 (crate).
