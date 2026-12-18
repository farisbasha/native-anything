# Planted defects

Seventeen Django-to-FastAPI porting mistakes, pre-registered with their predicted result in [PREREG.md](PREREG.md)
before the port existed, planted one at a time with the shared runner on the final port: 16 caught, 1 missed; 16 of 17
as predicted. The unmodified port had no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| `caregiver-deletes-child` | the port's data migration also gives the caregiver group core.delete_child | `port/migrations/data/auth.json` | a finding; seen: 22 findings: group_permissions: 1 row(s) stored by fastapi that django does not store | caught |  |
| `read-only-writes` | the port's data migration also gives the read_only group core.add_feeding | `port/migrations/data/auth.json` | a finding; seen: 2 findings: group_permissions: 1 row(s) stored by fastapi that django does not store | caught |  |
| `overlap-allowed` | a sleep entry that overlaps another one of the same child is accepted | `port/app/core.py` | a finding; seen: 13 findings: sleep: 1 row(s) stored by fastapi that django does not store | caught |  |
| `duration-not-stored` | a feeding is stored without its duration | `port/app/resources.py` | a finding; seen: 21 findings: feedings.duration: stored value differs for 2 row(s), e.g. {id=3}: "00:40:00" vs null | caught |  |
| `timer-kept` | a timer used for an entry is kept instead of deleted | `port/app/main.py` | a finding; seen: 3 findings: timers: 2 row(s) stored by fastapi that django does not store | caught |  |
| `tag-last-used-kept` | tagging an entry does not update the tag's last_used | `port/app/core.py` | missed (pre-registered) | missed | the clock is frozen on both sides, so a tag's creation time and the time it is used are the same instant (pre-registered as missed) |
| `page-size-50` | lists default to 50 items instead of 100 | `port/app/settings.py` | missed (pre-registered); seen: 1 findings: GET /api/feedings/: value of `previous` differs | caught |  |
| `ordering-ignored` | ?ordering= is ignored on feedings | `port/app/resources.py` | a finding; seen: 4 findings: GET /api/feedings/: fastapi adds field(s) `results[1].tags[0]`, `results[1].tags[1]` that django does not return | caught |  |
| `child-filter-ignored` | ?child= is ignored on diaper changes | `port/app/resources.py` | a finding; seen: 3 findings: GET /api/changes/ returns 200 on fastapi; django returns 400 | caught |  |
| `no-event-on-delete` | deleting an entry queues no webhook event | `port/app/main.py` | a finding; seen: 1 findings: webhook_events: 2 row(s) stored by django are not stored by fastapi after the same requests | caught |  |
| `webhook-secret-read` | a webhook endpoint's secret is shown when it is read back | `port/app/resources.py` | a finding; seen: 4 findings: PATCH /api/webhook-endpoints/{{hook_2}}/: fastapi adds field(s) `secret` that django does not return (possible data exposure) | caught |  |
| `csrf-not-checked` | a cookie-authenticated POST without the CSRF header is accepted | `port/app/auth.py` | a finding; seen: 115 findings: children: 1 row(s) stored by fastapi that django does not store | caught |  |
| `expired-access-accepted` | a caregiver whose access expired can still use their key | `port/app/auth.py` | a finding; seen: 1 findings: GET /api/children/ returns 200 on fastapi; django returns 403 | caught |  |
| `feeding-index-missing` | the port's migration leaves out the index on feeding (child, start) | `port/migrations/versions/0001_schema.py` | a finding; seen: 1 findings: schema_indexes: 1 row(s) stored by django are not stored by fastapi after the same requests | caught |  |
| `session-cookie-scripts` | the session cookie is set without HttpOnly | `port/app/main.py` | a finding; seen: 5 findings: POST /api/auth/login/: cookie sessionid attributes differ: fastapi [SameSite=lax; Path=/; Max-Age; Expires], django [HttpOnly; SameSite=lax; Path=/; Max-Age; Expires] | caught |  |
| `future-weight-allowed` | a weight dated in the future is accepted | `port/app/resources.py` | a finding; seen: 8 findings: webhook_events: 1 row(s) stored by fastapi that django does not store | caught |  |
| `slug-ascii-only` | child slugs drop non-ASCII letters | `port/app/resources.py` | a finding; seen: 13 findings: app_data: 1 row(s) stored by fastapi that django does not store | caught |  |

One prediction was wrong, the other way round: `page-size-50` was predicted missed (no list holds more than 50 rows)
and was caught, because `feedings/page-past-end` asks for `?offset=50` and the `previous` link of that answer carries
the page size (`limit=50` against `limit=100`). The workflow reports a run whose results differ from the predictions
as failed (exit 2); that is the only reason run 50161922038 is red. `tag-last-used-kept` was missed as predicted: the
frozen clock makes a tag's creation time and its use the same instant. A control run of the untouched port came first
and had 0 findings, so each "caught" above is its defect.

How it ran: `scripts/api-proof/mutants.mjs examples/api-django-to-fastapi-babybuddy --rwa-args "--no-probes --noise-runs 0"`
through the workflow "API seeded defects (hosted)" on a GitHub-hosted ubuntu runner (Docker), run 50161922038. Result:
`examples/api-django-to-fastapi-babybuddy/results/mutants.json`. `csrf-not-checked` patches the CSRF check where the
port has it since port log entry 23 (the same mistake, a different line).
