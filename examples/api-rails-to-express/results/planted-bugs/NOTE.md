# Planted defects

Two sets are kept here.

1. The first four defects (`planted/*.patch`, `planted-bugs.api.json`, the report next to this file) were replayed in one
   run before the timestamp normalisation kept its shape: 3 of 4 caught, the missing-milliseconds time was masked.
2. `rig/mutants.json` plants 15 defects one at a time with the shared runner (`scripts/api-proof/mutants.mjs`, hosted by
   `api-mutants.yml`, run with `--no-probes --noise-runs 0`, 277 corpus requests plus the isolated write trials per run). The first
   four are the same defects as in (1). Run on 17 Dec 2026 with the judge that keeps the timestamp shape (PR 345).

Result: 14 of 15 caught, 1 missed with its reason; the baseline (no defect) is clean. The whole list does not fit the 340 minute
limit of one hosted job (about 20 minutes per defect), so it ran as one full job that stopped after 14 and a second job with the last five
(the `email-always-visible` row comes from that second job).

| Defect | What is planted | Result | First finding, or why it was missed |
|---|---|---|---|
| topic-delete-no-owner-check | any user can delete any topic | caught (21 findings) | replies: 2 row(s) stored by rails are not stored by express after the same requests |
| reply-hard-delete | a deleted reply is removed from the table instead of soft deleted | caught (5 findings) | replies: rails keeps 2 soft-deleted row(s); express keeps 1 |
| json-time-without-milliseconds | JSON times lose their milliseconds (2026-01-01T00:00:00Z) | caught (101 findings) | GET /api/v3/hello: value of `user.created_at` differs |
| like-own-topic-allowed | a user can like their own topic or reply | caught (13 findings) | actions: 1 row(s) stored by express that rails does not store |
| access-denied-as-404 | 403 AccessDenied answers 404 | caught (28 findings) | POST /api/v3/topics/{{t_alice}}/replies returns 404 on express; rails returns 403 |
| topic-node-name-missing | topic JSON has no node_name | caught (60 findings) | GET /api/v3/notifications: express omits field(s) `notifications[0].topic.node_name`, `notifications[1].topic. |
| last-reply-login-missing-not-null | last_reply_user_login is omitted instead of null | caught (48 findings) | GET /api/v3/notifications: express omits field(s) `notifications[1].topic.last_reply_user_login`, `notificatio |
| recent-topics-oldest-first | type=recent lists the oldest topic first | caught (6 findings) | GET /api/v3/topics: type of `topics[0].last_reply_user_id`, `topics[0].last_reply_user_login`, `topics[0].repl |
| ban-without-ability | any signed in user can ban a topic | caught (11 findings) | POST /api/v3/topics/{{t_bob}}/ban with the credentials the corpus uses: rails denied (403), express allowed (2 |
| reply-update-without-ability | any signed in user can edit any reply | caught (2 findings) | POST /api/v3/replies/{{r_carol}} as other-user: rails denied (403), express allowed (200) - NEW OPENED A DOOR |
| offset-off-by-one | the topic list skips its first row | caught (47 findings) | GET /api/v3/topics: express omits field(s) `topics[9]` that rails returns |
| ban-error-text | the ban refusal message reads differently | caught (1 findings) | POST /api/v3/topics/{{t_bob}}/ban: error body wording differs (status 403) |
| replies-count-as-string | topic replies_count is a string | caught (60 findings) | GET /api/v3/notifications: type of `notifications[0].topic.replies_count`, `notifications[1].topic.replies_cou |
| popular-includes-five-likes | type=popular lists topics with exactly 5 likes | MISSED (0 findings) | the corpus has no topic with exactly five likes, so the boundary between more than five and five or more is never reached |
| email-always-visible | every user's email is shown, not only to the owner or when public | not measured yet | |

Kinds covered: wrong status, missing field, null versus missing, wrong order, auth bypass (3), pagination off by one, error
message text, number as string, timestamp format, soft delete, business rule (like own topic), data leak.
The one miss is a boundary the corpus never reaches (a topic with exactly five likes); a test case for it would catch it.
