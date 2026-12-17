---
when: phase=port|fix, area=auth
level: must
check: G16
evidence: examples/symfony-demo/PORT-LOG.md
---
# Security: sessions, sign-in, CSRF, voters

| id | Symfony | Laravel | Why |
|---|---|---|---|
| security.01 | PHP sessions: `PHPSESSID`, `path=/; httponly; samesite=lax`, no expiry; stored and sent only when written; sent again only when the id changes; an unknown id is replaced | a session middleware with exactly these rules over Laravel's session store (`../../../examples/api-symfony-to-laravel/port/app/Http/Middleware/SymfonySession.php`); not `StartSession` | `StartSession` starts a session for every visitor, adds `_token` and sends the cookie on every response. |
| security.02 | the web group has no cookie encryption | drop `EncryptCookies` and `ValidateCsrfToken` from the `web` group | The session id is a plain value; CSRF is the original's own check (security.03). |
| security.03 | stateless CSRF (`stateless_token_ids`): fields carry `csrf-token`; accepted on a same-origin `Origin`/`Referer`/`Sec-Fetch-Site` or a double-submit cookie | port `SameOriginCsrfTokenManager` (`../../../examples/api-symfony-to-laravel/port/app/Security/Csrf.php`), the remembered strategy included | A random `_token` changes every form; skipping the check accepts what the original refuses (422). |
| security.04 | `csrf_token('delete')` is kept in the session and written differently on every render | a session token rendered as `random.pad.(pad XOR token)` | Its value differs between two runs of the original: capture it, do not mask whole forms. |
| security.05 | `form_login` failure: last user name and error in the session, `302` to the absolute sign-in URL, remember-me cookie cleared | the same (`SecurityController::check`) | Five sign-in requests of the proof. |
| security.06 | success: new session id, target = `_target_path`, else the saved target, else `default_target_path`, as absolute URLs | the same; the sign-in page itself saves `admin_index` as the target | A `ROLE_USER` who opened the sign-in page lands on the admin and gets a 403, as in the original. |
| security.07 | `REMEMBERME`: `expires`, `Max-Age=604800`, `path=/`, `httponly`, no `samesite`; cleared with `deleted` when not asked for and on every failure | `Cookie` and `clearCookie()` with those arguments | The cookie comparison reads names and attribute sets. |
| security.08 | logout: CSRF on `_csrf_token`; invalid: 403 page; valid: session invalidated, `REMEMBERME` cleared, `302` to `http://host/` | the same (`SecurityController::logout`) | Without a `Referer` the stateless check fails: 403. |
| security.09 | a voter (`PostVoter`) | a policy (`../../../examples/api-symfony-to-laravel/port/app/Policies/PostPolicy.php`) checked with `Gate::forUser()` | Same decision; `#[IsGranted]` messages stay on the 403 page. |
| security.10 | the user is refreshed from the database on each request; a changed password signs out | keep the password hash with the session and compare it on every request | After a password change the old session must not work. |
| security.11 | password hasher `auto` (bcrypt, cost 13) | `config/hashing.php` bcrypt with 13 rounds, no rehash on login | The proof compares the cost of every stored hash. |
| security.12 | the entry point saves the wanted URL only for safe, non-XHR requests | the same | A POST from a visitor gets no session cookie. |
