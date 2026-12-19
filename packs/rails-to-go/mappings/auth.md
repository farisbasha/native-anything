---
when: phase=port|fix, mode=api, area=auth
level: must
check: G16
evidence: examples/api-rails-to-go/port/src/oauth.go
---
# Doorkeeper and Devise in Go

The grants, errors and abilities are [rails-to-express auth-and-abilities](../../rails-to-express/mappings/auth-and-abilities.md);
these rows are the Go side.

| id | Rails | Go | Why |
|---|---|---|---|
| auth.01 | `doorkeeper_token` reads a Bearer header, then the `access_token` and `bearer_token` parameters; `current_user` does not check the token, `doorkeeper_authorize!` does (revoked, expired, scope) | one lookup per request, cached in the request context, made before the action reads anything else | A revoked token still names a `current_user` on the public endpoints. |
| auth.02 | Devise compares bcrypt of the password with the pepper appended; bcrypt reads at most 72 bytes | `bcrypt.CompareHashAndPassword(hash, first 72 bytes of password+pepper)` | The pepper alone is 128 characters, and x/crypto refuses input over 72 bytes instead of cutting it. |
| auth.03 | the password grant runs Devise (lockable, trackable) before Doorkeeper checks the client, and `warden.logout` makes the cookie store write `_homeland_session` | authenticate the user first, then the client; set the session cookie on every password-grant answer | A wrong client still counts a failed attempt; the cookie is compared by name and attributes (planted defect `password-grant-no-session-cookie`). |

Calibrated: Doorkeeper and Devise as the original's Gemfile.lock resolves them, golang.org/x/crypto 0.62.
