# Planted defects

19 realistic Django-to-Go porting mistakes, written and predicted in [PREREG.md](PREREG.md) before any defect run,
planted one at a time with the shared runner: **15 of 19 caught**, every result as predicted. The unmodified port, run first, had
no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| `mux-405-plain-text` | a wrong method answered with http.Error(w, "Method Not Allowed", 405), the mux's own answer, instead of Django's HTML page | `port/src/django.go` | a finding; seen: 9 findings: DELETE /api/users (DELETE on a POST route): content type is "text/plain" on go, "text/html" on django | caught |  |
| `mux-404-plain-text` | an unknown path answered with http.NotFound, instead of Django's HTML 404 page | `port/src/django.go` | a finding; seen: 1 findings: GET /rwa-unknown-route (route that does not exist): content type is "text/plain" on go, "text/html" on django | caught |  |
| `middleware-inside-mux` | the security headers and Vary: origin added by a wrapper around each route handler, so the 404 page answered outside the routes has none | `port/src/main.go` | a finding; seen: 5 findings: GET /rwa-unknown-route (route that does not exist): header cross-origin-opener-policy is "(absent)" on go, "same-origin" on django | caught |  |
| `nil-tag-slice` | an article with no tags answers "tagList": null (a nil Go slice) instead of [] | `port/src/articles.go` | a finding; seen: 23 findings: PUT /api/articles/{{slug}}: type of `article.tagList` differs | caught |  |
| `rfc3339nano-times` | timestamps written with time.RFC3339Nano, which keeps up to nine digits and drops trailing zeros | `port/src/articles.go` | a finding; seen: 68 findings: POST /api/articles: value of `article.createdAt`, `article.updatedAt` differs | caught |  |
| `json-content-type-gate` | the body is read only with Content-Type: application/json, anything else is 415 | `port/src/ninja.go` | a finding; seen: 87 findings: POST /api/articles (sent without Content-Type) returns 415 on go; django returns 201 | caught |  |
| `jwt-error-optional-401` | a bad token on a pass_even route answers 401, as a JWT middleware does, instead of reading the request as anonymous | `port/src/auth.go` | a finding; seen: 1 findings: GET /api/articles/{{slug}}/comments (Authorization is a malformed token) returns 401 on go; django returns 200 | caught |  |
| `jwt-error-required-401` | a bad token on a required route answers the 401 JSON instead of Django's HTML 500 page | `port/src/auth.go` | a finding; seen: 54 findings: POST /api/articles (Authorization is a malformed token) returns 401 on go; django returns 500 | caught |  |
| `byte-length-username` | max_length of the username counted with len() (bytes) instead of characters | `port/src/ninja.go` | none (predicted miss) | missed | No request sends a username of 31 to 60 characters with non-ASCII letters, so bytes and characters agree (the too-long probe sends 300 ASCII characters). |
| `iso-always-millis` | a time is always written with three fraction digits, also when its microsecond is 0 (Django then writes none) | `port/src/articles.go` | none (predicted miss) | missed | About one timestamp in a million falls on a whole second, so a run almost never writes one; the judge keeps a timestamp's shape but has nothing to compare. |
| `follow-direction-reversed` | the follow row is written with the follower in from_user_id | `port/src/accounts.go` | a finding; seen: 22 findings: follows: 3 row(s) stored by go that django does not store | caught |  |
| `pbkdf2-600000` | passwords hashed with 600,000 iterations (Django 4.2's count) instead of 1,000,000 | `port/src/auth.go` | a finding; seen: 1 findings: users.password: stored value differs for 19 row(s), e.g. {username=role_other_r1}: "pbkdf2_sha256$1000000" vs "pbkdf2_sha256$600000" | caught |  |
| `session-not-stored` | a token is issued without its jwt_ninja_session row | `port/src/auth.go` | a finding; seen: 411 findings: articles: 2 row(s) stored by django are not stored by go after the same requests | caught |  |
| `comment-hard-delete` | a deleted comment is removed from the table instead of stamped | `port/src/comments.go` | a finding; seen: 1 findings: comments: django keeps 1 soft-deleted row(s); go keeps 0 | caught |  |
| `vary-cookie-dropped` | the article list answers without Vary: Cookie | `port/src/articles.go` | a finding; seen: 14 findings: GET /api/articles: header vary is "origin" on go, "cookie, origin" on django | caught |  |
| `negative-window-clamped` | a negative limit or offset is clamped to 0 instead of Django's 500 | `port/src/articles.go` | a finding; seen: 2 findings: GET /api/articles (limit=-1) returns 200 on go; django returns 500 | caught |  |
| `mail-to-own-comment` | the article author is mailed about their own comment | `port/src/effects.go` | a finding; seen: 5 findings: POST /api/articles/{{slug}}/comments: go sends 1 email to cmt_r1@test.com that django does not | caught |  |
| `favorite-twice-200` | favoriting an article twice answers 200 (the original's unlisted 409 is a 500) | `port/src/articles.go` | none (predicted miss) | missed | No request of the corpus favorites the same article twice, so the original's 500 there is never compared (the Axum table missed it for the same reason). |
| `cors-origin-not-echoed` | Access-Control-Allow-Origin: * is not sent for a request with an Origin | `port/src/django.go` | none (predicted miss) | missed | No request of the corpus sends an Origin header, so neither side sends Access-Control-Allow-Origin. |

How it ran: `scripts/api-proof/mutants.mjs examples/api-django-to-go --rwa-args "--noise-runs 0"` (probes on) through the
workflow "API seeded defects (hosted)" on a GitHub-hosted ubuntu runner (Docker), run
[50412981853](https://github.com/farisbasha/rewrite-anything/actions/runs/50412981853), 19 Dec 2026, port commit 213341e0 (the port before PORT-LOG entries 7 and 8: the union error keys of `PUT /api/user` and the SMTP
client changed after it; no planted patch touches either text, and every patch still applies to the final port). Result:
`examples/api-django-to-go/results/mutants.json`.
