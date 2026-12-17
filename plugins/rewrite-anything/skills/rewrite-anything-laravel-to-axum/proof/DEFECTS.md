# Planted defects

Sixteen realistic Laravel-to-Rust porting mistakes, one at a time, with the shared runner, on the final port and the
full corpus with its generated probes: 16 of 16 caught. Every defect was predicted to be caught (`rig/mutants.json`,
committed before the run). The unmodified port had no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| `comment-hard-delete` | a deleted comment is removed from the table instead of soft-deleted (the original stamps deleted_at) | `port/src/handlers.rs` | a finding; seen: 1 findings: comments: laravel keeps 1 soft-deleted row(s); axum keeps 0 | caught |  |
| `comment-delete-any-author` | any signed-in user can delete any comment (CommentPolicy only lets its author) | `port/src/handlers.rs` | a finding; seen: 5 findings: DELETE /api/articles/{{slug}}/comments/{{comment_id}} as other-user: laravel denied (403), axum allowed (200) | caught |  |
| `article-delete-without-owner-check` | any signed-in user can delete any article (ArticlePolicy only lets its author) | `port/src/handlers.rs` | a finding; seen: 8 findings: DELETE /api/articles/{{slug}} as other-user: laravel denied (403), axum allowed (200) - NEW OPENED A DOOR | caught |  |
| `mail-to-own-comment` | the author is mailed about their own comment | `port/src/handlers.rs` | a finding; seen: 5 findings: POST /api/articles/{{slug}}/comments: axum sends 1 email to cmt_r1@test.com that laravel does not | caught |  |
| `no-mail-on-follow` | following someone sends no mail | `port/src/handlers.rs` | a finding; seen: 3 findings: POST /api/profiles/feedc_{{uid}}/follow: laravel sends 1 email to feedc_r1@test.com that axum does not | caught |  |
| `follow-mail-every-time` | a follow that already exists sends the mail again (the original only on a new attachment) | `port/src/handlers.rs` | a finding; seen: 1 findings: POST /api/profiles/carol{{uid}}/follow: axum sends 1 email to carolr1@fixture.test that laravel does not | caught |  |
| `webhook-drops-slug` | the article webhook is posted without the slug | `port/src/effects.rs` | a finding; seen: 12 findings: POST /api/articles: payload of POST / differs at `slug` | caught |  |
| `favorited-for-anonymous` | `favorited` is answered to anonymous readers too (the resource adds it only for a signed-in user) | `port/src/db.rs` | a finding; seen: 11 findings: GET /api/articles: axum adds field(s) `articles[0].favorited` that laravel does not return | caught |  |
| `following-for-anonymous` | `following` is answered to anonymous readers too | `port/src/db.rs` | a finding; seen: 19 findings: GET /api/articles: axum adds field(s) `articles[0].author.following` that laravel does not return | caught |  |
| `validation-message-without-count` | the 422 message drops "(and N more errors)" | `port/src/errors.rs` | a finding; seen: 38 findings: PUT /api/articles/{{slug}}: error body wording differs (status 422) | caught |  |
| `register-200` | register answers 200 instead of 201 | `port/src/handlers.rs` | a finding; seen: 18 findings: POST /api/users returns 200 on axum; laravel returns 201 | caught |  |
| `bcrypt-cost-12` | passwords are hashed with cost 12 instead of Laravel's BCRYPT_ROUNDS 10 | `port/src/main.rs` | a finding; seen: 1 findings: users.password: stored value differs for 19 row(s), e.g. {username=role_other_r1}: "bcrypt10" vs "bcrypt12" | caught |  |
| `login-failure-401` | wrong credentials answer 401 instead of the original's 422 | `port/src/handlers.rs` | a finding; seen: 1 findings: POST /api/users/login returns 401 on axum; laravel returns 422 | caught |  |
| `tags-by-name` | GET /api/tags lists tags by name instead of the table's order | `port/src/handlers.rs` | a finding; seen: 6 findings: GET /api/tags (limit=0): value of `tags[1]`, `tags[2]`, `tags[3]`, `tags[4]` differs | caught |  |
| `negative-limit-accepted` | `limit` and `offset` lose `min:0`, so a negative value is no longer a 422 | `port/src/handlers.rs` | a finding; seen: 2 findings: GET /api/articles (limit=-1) returns 500 on axum; laravel returns 422 | caught |  |
| `not-found-message` | a missing record answers `Not found.` instead of `Resource not found.` | `port/src/errors.rs` | a finding; seen: 63 findings: GET /api/articles/{{slug}}: error body wording differs (status 404) | caught |  |

How it ran: `scripts/api-proof/mutants.mjs examples/api-laravel-to-axum --rwa-args "--noise-runs 0"` through the
workflow "API seeded defects (hosted)" on a GitHub-hosted ubuntu runner (Docker), run 50100200630, 17 Dec 2026.
Result: `examples/api-laravel-to-axum/results/mutants.json`. Mails and webhook calls are compared, which is how
`mail-to-own-comment`, `no-mail-on-follow`, `follow-mail-every-time` and `webhook-drops-slug` were caught.
