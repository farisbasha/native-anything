# Planted defects

Sixteen Rails-to-Rust porting mistakes, one at a time, with the shared runner, on the final port: 15 of 16 caught. The
first fifteen translate the rails-to-express table into this port; `block-list-of-others` is new. One miss,
`popular-includes-five-likes`, was predicted before the run (`rig/mutants.json`) for the same reason as in
rails-to-express. Each half's unmodified port had no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| `topic-delete-no-owner-check` | any user can delete any topic | `port/src/routes.rs` | a finding; seen: 21 findings: replies: 2 row(s) stored by rails are not stored by axum after the same requests | caught |  |
| `reply-hard-delete` | a deleted reply is removed from the table instead of soft deleted | `port/src/topics.rs` | a finding; seen: 5 findings: replies: rails keeps 2 soft-deleted row(s); axum keeps 1 | caught |  |
| `json-time-without-milliseconds` | JSON times lose their milliseconds (2026-01-01T00:00:00Z) | `port/src/rails.rs` | a finding; seen: 101 findings: GET /api/v3/hello: value of `user.created_at` differs | caught |  |
| `like-own-topic-allowed` | a user can like their own topic or reply | `port/src/routes.rs` | a finding; seen: 13 findings: actions: 1 row(s) stored by axum that rails does not store | caught |  |
| `access-denied-as-404` | 403 AccessDenied answers 404 | `port/src/main.rs` | a finding; seen: 28 findings: POST /api/v3/topics/{{t_alice}}/replies returns 404 on axum; rails returns 403 | caught |  |
| `topic-node-name-missing` | topic JSON has no node_name | `port/src/views.rs` | a finding; seen: 60 findings: GET /api/v3/notifications: axum omits field(s) `notifications[0].topic.node_name`, `notifications[1].topic.nod | caught |  |
| `last-reply-login-missing-not-null` | last_reply_user_login is omitted instead of null | `port/src/views.rs` | a finding; seen: 48 findings: GET /api/v3/notifications: axum omits field(s) `notifications[1].topic.last_reply_user_login`, `notifications[ | caught |  |
| `recent-topics-oldest-first` | type=recent lists the oldest topic first | `port/src/routes.rs` | a finding; seen: 6 findings: GET /api/v3/topics: type of `topics[0].last_reply_user_id`, `topics[0].last_reply_user_login`, `topics[0].repl | caught |  |
| `ban-without-ability` | any signed in user can ban a topic | `port/src/routes.rs` | a finding; seen: 11 findings: POST /api/v3/topics/{{t_bob}}/ban with the credentials the corpus uses: rails denied (403), axum allowed (200) | caught |  |
| `reply-update-without-ability` | any signed in user can edit any reply | `port/src/routes.rs` | a finding; seen: 2 findings: POST /api/v3/replies/{{r_carol}} as other-user: rails denied (403), axum allowed (200) - NEW OPENED A DOOR | caught |  |
| `offset-off-by-one` | the topic list skips its first row | `port/src/routes.rs` | a finding; seen: 47 findings: GET /api/v3/topics: axum omits field(s) `topics[9]` that rails returns | caught |  |
| `ban-error-text` | the ban refusal message reads differently | `port/src/routes.rs` | a finding; seen: 1 findings: POST /api/v3/topics/{{t_bob}}/ban: error body wording differs (status 403) | caught |  |
| `replies-count-as-string` | topic replies_count is a string | `port/src/views.rs` | a finding; seen: 60 findings: GET /api/v3/notifications: type of `notifications[0].topic.replies_count`, `notifications[1].topic.replies_cou | caught |  |
| `popular-includes-five-likes` | type=popular lists topics with exactly 5 likes | `port/src/routes.rs` | no finding (predicted miss) | missed | predicted before the run: the corpus has no topic with exactly five likes, so the boundary between more than five and five or more is never reached (missed the same way in rails-to-express) |
| `email-always-visible` | every user's email is shown, not only to the owner or when public | `port/src/views.rs` | a finding; seen: 4 findings: GET /api/v3/users/erin: value of `user.email` differs | caught |  |
| `block-list-of-others` | a user can read another user's block list (the original answers 403) | `port/src/routes.rs` | a finding; seen: 2 findings: GET /api/v3/users/alice/blocked as other-user: rails denied (403), axum allowed (200) - NEW OPENED A DOOR | caught |  |

How it ran: `scripts/api-proof/mutants.mjs examples/api-rails-to-axum --rwa-args "--no-probes --noise-runs 0"` through
the workflow "API seeded defects (hosted)" on GitHub-hosted ubuntu runners (Docker) against Ruby China, in two halves
because one job holds about 14 defects of this corpus (about 20 minutes each): run 50111752527 (the first eight) and run
50129542988 (the last eight), 17 Dec 2026. Without probes: 277 requests plus the isolated write trials per defect.
Results: `examples/api-rails-to-axum/results/mutants-1.json` and `mutants-2.json`.
