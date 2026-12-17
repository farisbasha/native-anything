# Planted defects

Sixteen realistic Flask-to-Rust porting mistakes, one at a time, with the shared runner, on the final port and the
full corpus with its generated probes: 15 of 16 caught. Every defect was predicted to be caught (`rig/mutants.json`,
committed before the run); the one miss was not predicted, and its reason is below. The unmodified port had no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| `comment-delete-any-author` | any signed-in user can delete any comment (the original finds no comment of theirs and answers 500) | `port/src/handlers.rs` | a finding; seen: 27 findings: articles: 1 row(s) stored by flask are not stored by axum after the same requests | caught |  |
| `register-duplicate-409` | a taken username or email answers 409 instead of the original's 422 | `port/src/handlers.rs` | a finding; seen: 3 findings: POST /api/users returns 409 on axum; flask returns 422 | caught |  |
| `login-wrong-password-401` | a wrong password or unknown email answers 401 instead of the original's 404 `User not found` | `port/src/handlers.rs` | a finding; seen: 4 findings: POST /api/users/login returns 401 on axum; flask returns 404 | caught |  |
| `bcrypt-cost-10` | passwords are hashed with bcrypt cost 10 instead of the original's BCRYPT_LOG_ROUNDS 13 | `port/src/handlers.rs` | a finding; seen: 1 findings: users.password: stored value differs for 21 row(s), e.g. {username=role_other_r1}: "bcrypt13" vs "bcrypt10" | caught |  |
| `feed-implemented` | the feed answers an empty list instead of the original's 500 | `port/src/handlers.rs` | a finding; seen: 11 findings: GET /api/articles/feed returns 200 on axum; flask returns 500 | caught |  |
| `favorite-per-article` | favoriting checks the article itself, so a second article can be favorited (the original checks any favorite) | `port/src/handlers.rs` | a finding; seen: 7 findings: POST /api/articles/{{sb}}/favorite: value of `article.favorited`, `article.favoritesCount` differs | caught |  |
| `favorited-this-article` | `favorited` says whether the reader favorited this article (the original: whether they have exactly one favorite) | `port/src/db.rs` | a finding; seen: 3 findings: POST /api/articles/{{sb}}/favorite: value of `article.favorited` differs | caught |  |
| `trailing-slash-404` | a trailing slash is not ignored, so `/api/tags/` is a 404 | `port/src/main.rs` | a finding; seen: 16 findings: GET /api/tags/ returns 404 on axum; flask returns 200 | caught |  |
| `options-405` | OPTIONS is answered by the router (405) instead of Flask's automatic 200 | `port/src/main.rs` | a finding; seen: 1 findings: OPTIONS /api/articles returns 405 on axum; flask returns 200 | caught |  |
| `delete-article-with-comments` | deleting an article that has comments succeeds and deletes them (the original fails with 500 and keeps everything) | `port/src/handlers.rs` | a finding; seen: 40 findings: articles: 4 row(s) stored by flask are not stored by axum after the same requests | caught |  |
| `delete-missing-404` | deleting a missing or foreign article answers 404 JSON instead of the original's 500 | `port/src/handlers.rs` | a finding; seen: 18 findings: DELETE /api/articles/unknown-slug-{{uid}} returns 404 on axum; flask returns 500 | caught |  |
| `bearer-accepted` | the `Bearer` scheme is accepted as well as `Token` | `port/src/jwt.rs` | a finding; seen: 82 findings: articles: 1 row(s) stored by axum that flask does not store | caught |  |
| `empty-email-validated` | an empty email is validated (422) instead of dropped by `make_user` (then the original's 500) | `port/src/handlers.rs` | a finding; seen: 7 findings: POST /api/users returns 422 on axum; flask returns 500 | caught |  |
| `slug-ascii-only` | slugs keep only ASCII letters and digits (the original keeps letters of any script) | `port/src/slug.rs` | a finding | missed | not predicted: the slug of a create answer is captured and replaced by its variable name on each side, and the next request reads the article back with that side's own slug; the logical `articles` table has no slug column. A Rust slug that drops `é` is invisible to this corpus (also in the rerun 50094439458). Recorded in proof/README.md "Not covered" |
| `negative-limit-clamped` | a negative limit is clamped to 0 (the original passes it to SQLite, where -1 means no limit) | `port/src/handlers.rs` | a finding; seen: 2 findings: GET /api/articles (limit=-1): axum omits field(s) `articles[0]`, `articles[1]`, `articles[2]`, `articles[3]`,  | caught |  |
| `tags-by-name` | GET /api/tags lists tags by name instead of the table's order | `port/src/handlers.rs` | a finding; seen: 13 findings: GET /api/tags: value of `tags[0]`, `tags[1]`, `tags[2]`, `tags[4]`, `tags[5]`, `tags[6]` differs | caught |  |

How it ran: `scripts/api-proof/mutants.mjs examples/api-flask-to-axum --rwa-args "--noise-runs 0"` through the
workflow "API seeded defects (hosted)" on a GitHub-hosted ubuntu runner (Docker), run 50087751500, 17 Dec 2026
(`examples/api-flask-to-axum/results/mutants.json`). That run missed two defects. `bcrypt-cost-10` was missed because
the rig's database reader printed the SQLite BLOB of each hash as Python's `b'...'` repr, which the `bcrypt-cost`
treatment cannot read (it compared only the length); the reader was fixed (PREREG amendment 1) and run 50094439458
caught it (`results/mutants-rerun.json`). The row above shows that rerun; `slug-ascii-only` stayed missed in both.
