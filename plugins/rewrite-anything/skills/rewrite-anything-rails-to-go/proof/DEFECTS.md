# Planted defects

Eighteen Rails-to-Go porting mistakes, one at a time, with the shared runner, on the final port: 16 of 18 caught. The
first twelve translate the rails-to-axum table into this port; the last six are mistakes a Go port makes (a nil slice,
the mux's own 404, RFC 3339 times, a Go map's key order, a lost cookie, a lost `Vary`). Both misses were predicted in
[PREREG.md](PREREG.md) before the port existed. Each half's unmodified port had no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| `topic-delete-no-owner-check` | any user can delete any topic | `port/src/routes.go` | a finding; seen: 24 findings: replies: 2 row(s) stored by rails are not stored by go after the same requests | caught |  |
| `reply-hard-delete` | a deleted reply is removed from the table instead of soft deleted | `port/src/topics.go` | a finding; seen: 5 findings: replies: rails keeps 2 soft-deleted row(s); go keeps 1 | caught |  |
| `json-time-without-milliseconds` | JSON times lose their milliseconds (2026-01-01T00:00:00Z) | `port/src/db.go` | a finding; seen: 101 findings: GET /api/v3/hello: value of `user.created_at` differs | caught |  |
| `like-own-topic-allowed` | a user can like their own topic or reply | `port/src/routes.go` | a finding; seen: 13 findings: actions: 1 row(s) stored by go that rails does not store | caught |  |
| `access-denied-as-404` | 403 AccessDenied answers 404 ResourceNotFound | `port/src/main.go` | a finding; seen: 28 findings: POST /api/v3/topics/{{t_alice}}/replies returns 404 on go; rails returns 403 | caught |  |
| `topic-node-name-missing` | topic JSON has no node_name | `port/src/views.go` | a finding; seen: 60 findings: GET /api/v3/notifications: go omits field(s) `notifications[0].topic.node_name`, `notifications[1].topic.node_ | caught |  |
| `last-reply-login-omitempty` | last_reply_user_login is left out when it is null (omitempty) instead of written as null | `port/src/views.go` | a finding; seen: 48 findings: GET /api/v3/notifications: go omits field(s) `notifications[1].topic.last_reply_user_login`, `notifications[2] | caught |  |
| `recent-topics-oldest-first` | type=recent lists the oldest topic first | `port/src/routes.go` | a finding; seen: 6 findings: GET /api/v3/topics: type of `topics[0].last_reply_user_id`, `topics[0].last_reply_user_login`, `topics[0].repl | caught |  |
| `ban-without-ability` | any signed in user can ban a topic | `port/src/routes.go` | a finding; seen: 12 findings: POST /api/v3/topics/{{t_bob}}/ban with the credentials the corpus uses: rails denied (403), go allowed (200) - | caught |  |
| `offset-off-by-one` | the topic list skips one row more than offset | `port/src/routes.go` | a finding; seen: 47 findings: GET /api/v3/topics: go omits field(s) `topics[9]` that rails returns | caught |  |
| `email-always-visible` | every user's email is shown, not only to the owner or when public | `port/src/views.go` | a finding; seen: 4 findings: GET /api/v3/users/erin: value of `user.email` differs | caught |  |
| `popular-includes-five-likes` | type=popular lists topics with exactly 5 likes | `port/src/routes.go` | no finding (predicted miss) | missed | predicted before the run: no topic of the seed or the corpus has exactly five likes, so the boundary between more than five and five or more is never reached (missed the same way by the Express and Axum ports) |
| `liked-ids-nil-slice` | user_liked_reply_ids collected into a nil slice: null instead of [] for a reader without likes | `port/src/routes.go` | a finding; seen: 7 findings: GET /api/v3/topics/{{t_bob}}/replies: type of `meta.user_liked_reply_ids` differs | caught |  |
| `api-404-plain-text` | an unknown /api/v3 path answered with http.NotFound (404 page not found, text/plain) instead of the ResourceNotFound JSON | `port/src/main.go` | a finding; seen: 6 findings: GET /api/v3/does-not-exist: content type is "text/plain" on go, "application/json" on rails | caught |  |
| `times-rfc3339nano` | JSON times written with time.RFC3339Nano (up to nine digits, trailing zeros dropped) | `port/src/db.go` | a finding; seen: 101 findings: GET /api/v3/hello: value of `user.created_at` differs | caught |  |
| `views-go-map-key-order` | the topic view's keys come out sorted, as from a Go map through encoding/json | `port/src/views.go` | no finding (predicted miss) | missed | predicted before the run: the judge compares bodies by key and value, not by the order of the keys |
| `password-grant-no-session-cookie` | the password grant answers without the _homeland_session cookie | `port/src/main.go` | a finding; seen: 20 findings: POST /oauth/token: go does not set cookie _homeland_session, rails sets it [HttpOnly; SameSite=lax; Path=/; Ex | caught |  |
| `rendered-without-vary-accept` | rendered answers lack Vary: Accept | `port/src/frame.go` | a finding; seen: 245 findings: POST /api/v3/devices: header vary is "origin" on go, "accept, origin" on rails | caught |  |

How it ran: `scripts/api-proof/mutants.mjs examples/api-rails-to-go --rwa-args "--no-probes --noise-runs 0"` through the
workflow "API seeded defects (hosted)" on GitHub-hosted ubuntu runners (Docker) against Ruby China, in two halves of
nine: run 50430766148 (the first nine) and run 50430768963 (the last nine), 19 Dec 2026, both on the port commit of
the pull request. Without probes: 277 requests plus the isolated write trials per defect. Results:
`examples/api-rails-to-go/results/mutants-1.json` and `mutants-2.json`. Earlier runs 50423904270 and 50425525074 gave
the same results for sixteen defects; the two time defects did not build there because the unit tests ran in the image
(PORT-LOG entry 10), and run 50428540418 caught both after that change.
