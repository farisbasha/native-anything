---
when: phase=port|fix, mode=api, area=auth
level: should
check: review
evidence: examples/api-rails-to-express/port/src/oauth.ts
---
# Tokens, Devise passwords and abilities

| id | Rails | Express | Why |
|---|---|---|---|
| auth.01 | Doorkeeper `POST /oauth/token` (password, refresh_token, client_credentials) | One function with the same errors: `invalid_request` (400), `invalid_client` (401), `invalid_grant` (400), `unsupported_grant_type` (400), each with `WWW-Authenticate` and the same `error_description` text | Copy the texts from the running original, not from the OAuth spec. |
| auth.02 | Token strings | `randomBytes(32).toString('base64url')` (43 characters), `expires_in` 86400, scope `all`, `created_at` in epoch seconds | The body key order is `access_token, token_type, expires_in, refresh_token, scope, created_at`. `client_credentials` has no refresh token. |
| auth.03 | Refresh | Revoke the old token when a new one is made, then answer like a password grant | A second use of the same refresh token is `invalid_grant`. |
| auth.04 | Devise `database_authenticatable` with a pepper | `bcrypt.compare(password + pepper, hash)`, cost 10; the pepper comes from the initializer | bcrypt reads 72 bytes. The hash prefix `$2y$` is accepted by `bcryptjs`. |
| auth.05 | `find_for_database_authentication` override | Login or e-mail, any case, state not deleted | A blank username or password never reaches the lookup: `invalid_grant`. |
| auth.06 | Devise lockable (5 attempts), confirmable, trackable | Count failures, lock at 5, refuse unconfirmed users, count sign-ins and write `updated_at` | The sign-in changes `updated_at` of the user, which is the version of the cached user fragment. The mail that lets a locked user back in is not sent by the port; the corpus stays below the limit. |
| auth.07 | `doorkeeper_authorize!` | 401, empty `text/html` body, `WWW-Authenticate: Bearer realm="Homeland", error="invalid_token", error_description="The access token is invalid"` (or `expired`, `was revoked`) | JSON clients get no JSON body. |
| auth.08 | `current_user` from `doorkeeper_token` | Look the token up without checking expiry or revocation | An endpoint without `doorkeeper_authorize!` still knows the user of an expired or revoked token. The port does the same. |
| auth.09 | Token sources | `Authorization: Bearer`, then `access_token`, then `bearer_token` parameter; `Token <t>` is refused | |
| auth.10 | `doorkeeper_authorize!` called inside an action (`POST /topics/:id/replies`) | Run the rest of the action, then answer 500 | The 401 is rendered, the action goes on, and the next render raises `DoubleRenderError`. A token that names a user still creates the reply. |
| auth.11 | CanCan `Ability` by `state` | One `can(user, action, subject)` function: admin all; member and HR; VIP; maintainer adds Topic, Reply and Node; blocked, deleted and anonymous read only | `cannot create update destroy Reply, topic: { closed?: true }` comes after the member rules and before the maintainer rules. Order is the rule. |
| auth.12 | `Setting.admin_emails` | `ADMIN_EMAILS` | A user with an e-mail on the list is an admin whatever the stored state. |

Evidence: [oauth.ts](../../../examples/api-rails-to-express/port/src/oauth.ts), [ctx.ts](../../../examples/api-rails-to-express/port/src/http/ctx.ts), [ability.ts](../../../examples/api-rails-to-express/port/src/ability.ts),
[access matrix in the proof report](../../../examples/api-rails-to-express/results/rails-vs-express/report.html).
