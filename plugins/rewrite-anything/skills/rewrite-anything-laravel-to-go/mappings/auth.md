---
when: phase=port|fix, mode=api, area=auth
level: must
check: G16
evidence: examples/api-laravel-to-go/port/src/jwt.go
---
# The JWT guard and hashing in Go

The original signs its own tokens (`app/Jwt/*`, `app/Auth/JwtGuard.php`); a JWT library would issue and accept other
tokens. Bcrypt comes from `golang.org/x/crypto/bcrypt`. Source: the original's files at its pin, PHP's
`password_hash` manual page, x/crypto bcrypt docs.

| id | Laravel | Go | Why |
|---|---|---|---|
| auth.01 | `JwtGuard::getTokenForRequest`: `Authorization` starting with `Token `, else `?token=`, else the input `token`; PHP's `empty()` | the same order; `""` and `"0"` are no token | `Bearer` is anonymous on public routes and 401 on protected ones. |
| auth.02 | the token: padded base64 of the header and claims JSON (`json_encode`, `\/`), then of the hex HMAC-SHA256 with the raw `APP_KEY` string | issue and check the same bytes with `crypto/hmac` and `encoding/base64.StdEncoding` | Tokens issued by the original stay valid after the cutover. |
| auth.03 | `Validator::validate` signs the re-encoded header (defaults merged) and claims, then checks `alg`, `typ`, a non-zero `exp` and that the subject exists; any failure is no user. A header or claims part that decodes to a JSON scalar is a `TypeError`: 500 | the same checks; a failure is `nil`; the scalar case returns an error that becomes the 500 | A bad token is just anonymous: 401 `Unauthenticated.` on `auth:api` routes. The 500 was measured on the original (port log entry 12). |
| auth.04 | `Generator::token` reads `iat` after `addSeconds` moved `$now`: `iat` equals `exp`; a new token in every `UserResource` | the same claims, in the order `sub`, `iat`, `exp` | The signature covers the key order. |
| auth.05 | `Hash::make`: bcrypt `$2y$`, `BCRYPT_ROUNDS` 10; `Auth::attempt`: the user by email, then `Hash::check` | `bcrypt.GenerateFromPassword` at cost 10, then replace the `$2a$` prefix with `$2y$`; `CompareHashAndPassword` reads both | x/crypto writes `$2a$`; the hash is otherwise the same. Planted defect `bcrypt-min-cost`. |
| auth.06 | PHP's bcrypt reads at most 72 bytes of the password | cut to 72 bytes before hashing and comparing | x/crypto returns `ErrPasswordTooLong` above 72 bytes (a 500 where the original answers 201). |
| auth.07 | a failed login is 422 `The given data was invalid.` with `errors.user` `These credentials do not match our records.` | the same body | Planted defect `login-failure-401`. |

Calibrated: Laravel 9.17, golang.org/x/crypto 0.62.
