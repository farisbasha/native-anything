# Planted defects

Fifteen realistic Django-to-Rust porting mistakes, one at a time, with the shared runner, on the final port and the
full corpus with its generated probes: 14 of 15 caught. Every defect was predicted to be caught (`rig/mutants.json`,
committed before the run); the one miss was not predicted, and its reason is below. The unmodified port had no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| `comment-hard-delete` | a deleted comment is removed from the table instead of stamped (the original keeps it) | `port/src/handlers.rs` | a finding; seen: 1 findings: comments: django keeps 1 soft-deleted row(s); axum keeps 0 | caught |  |
| `comment-delete-any-user` | any logged-in user can delete any comment | `port/src/handlers.rs` | a finding; seen: 6 findings: DELETE /api/articles/{{slug}}/comments/{{comment_id}} as other-user: django denied (403), axum allowed (204) - NEW OPENED A DOOR | caught |  |
| `article-delete-keeps-comments` | deleting an article leaves its comments (Django's collector deletes them) | `port/src/handlers.rs` | a finding; seen: 9 findings: articles: 2 row(s) stored by axum that django does not store | caught |  |
| `mail-to-own-comment` | the author is mailed about their own comment | `port/src/handlers.rs` | a finding; seen: 5 findings: POST /api/articles/{{slug}}/comments: axum sends 1 email to cmt_r1@test.com that django does not | caught |  |
| `no-mail-on-follow` | following someone sends no mail | `port/src/handlers.rs` | a finding; seen: 5 findings: POST /api/profiles/feedc_{{uid}}/follow: django sends 1 email to feedc_r1@test.com that axum does not | caught |  |
| `self-follow-allowed` | a user may follow themselves (the original answers 403) | `port/src/handlers.rs` | a finding; seen: 5 findings: follows: 1 row(s) stored by axum that django does not store | caught |  |
| `duplicate-register-422` | a taken email or username answers 422 instead of 409 | `port/src/handlers.rs` | a finding; seen: 4 findings: POST /api/users returns 422 on axum; django returns 409 | caught |  |
| `password-hashed-sha1` | PUT /user stores the new password with a fast hash instead of PBKDF2 | `port/src/handlers.rs` | a finding; seen: 1 findings: users.password: stored value differs for 1 row(s), e.g. {username=ea_dup_r1}: "pbkdf2_sha256$1000000" vs "sha1$" | caught |  |
| `tags-in-insert-order` | the tag list of an article is answered in the order tags were linked, not sorted | `port/src/handlers.rs` | a finding; seen: 4 findings: POST /api/articles: value of `article.tagList[0]`, `article.tagList[1]` differs | caught |  |
| `favorite-twice-200` | favoriting twice is accepted (the original answers 500 from an unlisted 409) | `port/src/handlers.rs` | a finding | missed | not predicted: no request favorites an article its reader already favorites: the corpus favorites once, and every probe and isolated write trial starts from a fresh state, so the original's 500 (an unlisted 409) is never reached. A corpus gap, recorded in proof/README.md "Not covered" |
| `negative-window-clamped` | a negative limit or offset is clamped instead of the original's 500 | `port/src/handlers.rs` | a finding; seen: 4 findings: GET /api/articles (limit=-1) returns 200 on axum; django returns 500 | caught |  |
| `tags-by-name` | GET /tags lists tags by name instead of creation order | `port/src/handlers.rs` | a finding; seen: 6 findings: GET /api/tags (limit=0): value of `tags[1]`, `tags[2]`, `tags[3]`, `tags[4]` differs | caught |  |
| `blank-check-dropped` | an empty comment body is accepted | `port/src/handlers.rs` | a finding; seen: 1 findings: POST /api/articles/{{slug}}/comments returns 201 on axum; django returns 422 | caught |  |
| `favorited-always-false` | an article never reports `favorited` for its reader | `port/src/handlers.rs` | a finding; seen: 3 findings: POST /api/articles/{{slug}}/favorite: value of `article.favorited` differs | caught |  |
| `session-not-stored` | a token is issued without its jwt_ninja_session row, so every later request with it fails | `port/src/auth.rs` | a finding; seen: 397 findings: articles: 2 row(s) stored by django are not stored by axum after the same requests | caught |  |

How it ran: `scripts/api-proof/mutants.mjs examples/api-django-to-axum --rwa-args "--noise-runs 0"` through the
workflow "API seeded defects (hosted)" on a GitHub-hosted ubuntu runner (Docker), run 50038549563, 17 Dec 2026.
Result: `examples/api-django-to-axum/results/mutants.json`. Mails and webhook calls are compared, which is how
`mail-to-own-comment` and `no-mail-on-follow` were caught.
