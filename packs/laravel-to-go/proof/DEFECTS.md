# Planted defects

Seventeen realistic Laravel-to-Go porting mistakes, planned with a prediction each in [PREREG.md](PREREG.md) before the
port existed, written as patches (`examples/api-laravel-to-go/rig/mutants.json`) and committed before any defect run.
Run one at a time with the shared runner on the final port and the full corpus with its generated probes: 15 of 17
caught, and both misses were predicted as misses. The unmodified port (the runner's baseline) had no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| `comment-hard-delete` | a deleted comment is removed from the table instead of soft-deleted (data.08: SoftDeletes stamps deleted_at) | `port/src/handlers.go` | a finding; seen: 1 findings: comments: laravel keeps 1 soft-deleted row(s); go keeps 0 | caught |  |
| `comment-delete-any-author` | any signed-in user can delete any comment (CommentPolicy::delete lets only its author) | `port/src/handlers.go` | a finding; seen: 5 findings: DELETE /api/articles/{{slug}}/comments/{{comment_id}} as other-user: laravel denied (403), go allowed (200) - NEW OPENED A DOOR | caught |  |
| `article-update-without-owner-check` | any signed-in user can edit any article (ArticlePolicy::update lets only its author) | `port/src/handlers.go` | a finding; seen: 2 findings: PUT /api/articles/{{slug}} as other-user: laravel denied (403), go allowed (200) - NEW OPENED A DOOR | caught |  |
| `mail-to-own-comment` | the author is mailed about their own comment (SendNewCommentMail skips it) | `port/src/handlers.go` | a finding; seen: 5 findings: POST /api/articles/{{slug}}/comments: go sends 1 email to cmt_r1@test.com that laravel does not | caught |  |
| `follow-mail-every-time` | the follow mail is sent again when the pivot row already exists (the original only on a new attachment, data.04) | `port/src/handlers.go` | a finding; seen: 1 findings: POST /api/profiles/carol{{uid}}/follow: go sends 1 email to carolr1@fixture.test that laravel does not | caught |  |
| `webhook-drops-author` | the article webhook is posted without `author` | `port/src/effects.go` | a finding; seen: 12 findings: POST /api/articles: payload of POST / differs at `author` | caught |  |
| `favorited-for-anonymous` | `favorited` is written for every reader, false for anonymous ones (the resource adds it only for a signed-in user, data.09) | `port/src/db.go` | a finding; seen: 11 findings: GET /api/articles: go adds field(s) `articles[0].favorited` that laravel does not return | caught |  |
| `taglist-nil-slice` | a relation collected into a nil slice: `tagList` and `tags` encode as null instead of [] when empty | `port/src/db.go` | a finding; seen: 20 findings: POST /api/articles: type of `article.tagList` differs | caught |  |
| `validation-errors-go-map` | the 422 `errors` object is written with sorted keys, as a Go map would be, instead of in rule order | `port/src/errors.go` | none (expected miss) | missed | The JSON body comparator matches objects by key; the order of keys is not compared (src/modes/api/compare/json.ts), so a client that reads the raw text would see it and the proof cannot. |
| `json-html-escaped` | encoding/json's default escaping: `<`, `>` and `&` written as \u003c, \u003e, \u0026 | `port/src/phpjson.go` | none (expected miss) | missed | Bodies are compared after parsing, where \u003c and < are the same string; the escaped bytes are not compared. |
| `json-charset` | JSON answers say `application/json; charset=utf-8` instead of Symfony JsonResponse's bare `application/json` (headers.03) | `port/src/errors.go` | a finding; seen: 404 findings: POST /api/users: content type parameters are "charset=utf-8" on go, "(none)" on laravel | caught |  |
| `cors-only-on-routes` | HandleCors is applied only to answers of a matched route, not to the front handler's 404, 405 and OPTIONS answers (headers.01) | `port/src/main.go` | a finding; seen: 8 findings: DELETE /api/users (DELETE on a POST route): header vary is "(absent)" on go, "origin" on laravel | caught |  |
| `no-symfony-cache-control` | no default `Cache-Control: no-cache, private` on ordinary answers (headers.02) | `port/src/main.go` | a finding; seen: 416 findings: POST /api/users: header cache-control is "(absent)" on go, "no-cache, private" on laravel | caught |  |
| `bcrypt-min-cost` | passwords hashed with bcrypt.MinCost (4) instead of Laravel's BCRYPT_ROUNDS 10 | `port/src/handlers.go` | a finding; seen: 1 findings: users.password: stored value differs for 19 row(s), e.g. {username=role_other_r1}: "bcrypt10" vs "bcrypt04" | caught |  |
| `negative-limit-accepted` | `limit` and `offset` lose `min:0`, so a negative value is no longer a 422 | `port/src/handlers.go` | a finding; seen: 2 findings: GET /api/articles (limit=-1) returns 500 on go; laravel returns 422 | caught |  |
| `login-failure-401` | wrong credentials answer 401 instead of the original's 422 | `port/src/handlers.go` | a finding; seen: 1 findings: POST /api/users/login returns 401 on go; laravel returns 422 | caught |  |
| `timestamps-rfc3339` | Carbon dates printed with time.RFC3339 (`...:05Z`) instead of six zero fraction digits (data.06) | `port/src/db.go` | a finding; seen: 52 findings: POST /api/articles: value of `article.createdAt`, `article.updatedAt` differs | caught |  |

How it ran: `scripts/api-proof/mutants.mjs examples/api-laravel-to-go --rwa-args "--noise-runs 0"` through the workflow
"API seeded defects (hosted)" on a GitHub-hosted ubuntu runner (Docker), run 50380093845, 18 Dec 2026, on the branch of
the pull request. Result: `examples/api-laravel-to-go/results/mutants.json` ("caught 15 of 17; unexpected: none").
Mails and webhook calls are compared, which is how `mail-to-own-comment`, `follow-mail-every-time` and
`webhook-drops-author` were caught; behaviour headers are compared, which is how `json-charset`, `cors-only-on-routes`
and `no-symfony-cache-control` were caught. The two misses are limits of the judge, not of this port: it compares
parsed bodies, so key order and JSON escaping are invisible to it (listed under "Not covered" in [README.md](README.md)).
