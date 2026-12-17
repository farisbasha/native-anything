# Planted defects

Fifteen realistic Spring-to-Rust porting mistakes, one at a time, with the shared runner. 13 of 15 caught; the 2
misses were predicted before the run and the reason is given. The unmodified port had no finding in both runs.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| `slash-stripped-before-security` | the trailing slash is removed before Spring Security's check, so `GET /tags/` is public | `port/src/main.rs` | a finding; seen: 4 findings, run 50001797887: GET /tags/ returns 405 on axum; spring returns 200 | caught |  |
| `security-inside-router` | Spring's layers are attached with Router::layer, inside the router | `port/src/main.rs` | a finding; seen: 22 findings, run 50001797887: GET /tags/ anonymously: spring denied (401), axum allowed (200) - NEW OPENED A DOOR | caught |  |
| `tags-in-request-order` | tags are stored in request order instead of Java's HashSet order | `port/src/handlers.rs` | a finding; seen: 21 findings, run 50003913106: POST /articles: value of `article.tagList[0]`, `article.tagList[1]`, `article.tagList[2]`, | caught |  |
| `cursor-dropped` | the `cursor` key Jackson writes from getCursor() is left out of articles | `port/src/db.rs` | a finding; seen: 43 findings, run 50001797887: POST /articles: axum omits field(s) `article.cursor` that spring returns | caught |  |
| `article-id-dropped` | the article's internal `id` is left out of the answer | `port/src/db.rs` | a finding; seen: 43 findings, run 50001797887: POST /articles: axum omits field(s) `article.id` that spring returns | caught |  |
| `bad-body-422` | a body Jackson cannot read answers 422 instead of a 400 with no body | `port/src/spring.rs` | a finding; seen: 28 findings, run 50001797887: POST /users (body is not valid JSON) returns 422 on axum; spring returns 400 | caught |  |
| `415-without-accept` | the 415 answer leaves out the Accept header | `port/src/spring.rs` | none (predicted miss) (run 50001797887) | missed | the comparison reads status, content type, www-authenticate, allow and location only; Accept is not compared |
| `password-hashed-on-update` | PUT /user hashes the new password (the original stores it as sent) | `port/src/handlers.rs` | a finding; seen: 2 findings, run 50001797887: POST /users/login returns 200 on axum; spring returns 422 | caught |  |
| `anonymous-favorites-count` | an anonymous reader gets the real favoritesCount of a single article (the original answers 0) | `port/src/handlers.rs` | a finding; seen: 1 findings, run 50001797887: GET /articles/{{slug}}: value of `article.favoritesCount` differs | caught |  |
| `empty-page-guarded` | the feed skips fillExtraInfo on an empty page (the original fails with 500 on the empty in-list) | `port/src/handlers.rs` | a finding; seen: 4 findings, run 50001797887: GET /articles/feed returns 200 on axum; spring returns 500 | caught |  |
| `comment-delete-any-user` | any logged-in user can delete any comment | `port/src/handlers.rs` | a finding; seen: 4 findings, run 50001797887: DELETE /articles/{{slug}}/comments/{{cid}} returns 204 on axum; spring returns 403 | caught |  |
| `article-update-any-user` | any logged-in user can update any article | `port/src/handlers.rs` | a finding; seen: 6 findings, run 50001797887: PUT /articles/{{slug}} returns 200 on axum; spring returns 403 | caught |  |
| `null-bio-written` | a null bio in PUT /user is written as NULL (the original ignores null and empty values) | `port/src/handlers.rs` | a finding; seen: 2 findings, run 50003913106: PUT /user: type of `user.bio` differs | caught |  |
| `updated-at-written` | PUT /articles/{slug} also writes updated_at (the original's mapper never does) | `port/src/handlers.rs` | none (predicted miss) (run 50001797887) | missed | the judge masks timestamp values (since #345 it keeps their shape, which this patch does not change), and updated_at is not a column of the logical tables |
| `error-page-with-message` | Spring Boot's error JSON gains a `message` key (server.error.include-message=always) | `port/src/spring.rs` | a finding; seen: 139 findings, run 50001797887: GET /articles/{{slug}}: error body shape differs (status 404) | caught |  |

How it ran: `scripts/api-proof/mutants.mjs examples/api-spring-to-axum --rwa-args "--noise-runs 0"` through the
workflow "API seeded defects (hosted)" on a GitHub-hosted ubuntu runner (Docker), 17 Dec 2026. Run 50001797887 ran
the table first: 11 caught, 2 predicted misses, `tags-in-request-order` did not build (an error in the patch, never a
miss) and `bio-can-be-cleared` changed nothing observable (`UserMapper` already drops empty values), so it was replaced
by `null-bio-written`. Run 50003913106 ran those two. Artifacts: `examples/api-spring-to-axum/results/mutants-run1.log`
and `mutants-rerun.json`.
