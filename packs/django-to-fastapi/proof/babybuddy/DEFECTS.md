# Planted defects

Seventeen Django-to-FastAPI porting mistakes, pre-registered with their predicted result in [PREREG.md](PREREG.md)
(merged before any port file) and in `examples/api-django-to-fastapi-babybuddy/rig/mutants.json`, planted one at a
time with the shared runner (`scripts/api-proof/mutants.mjs`) on the final port.

Status: the hosted run "API seeded defects (hosted)" 50161922038 is running (each defect is a rebuild and a full proof
of both sides); this table gets its results in the next pull request. Nothing here is a result yet.

| Id | Defect | Where | Predicted | Result | Why missed |
|---|---|---|---|---|---|
| `caregiver-deletes-child` | the port's data migration also gives the caregiver group core.delete_child | `port/migrations/data/auth.json` | caught | pending |  |
| `read-only-writes` | the port's data migration also gives the read_only group core.add_feeding | `port/migrations/data/auth.json` | caught | pending |  |
| `overlap-allowed` | a sleep entry that overlaps another one of the same child is accepted | `port/app/core.py` | caught | pending |  |
| `duration-not-stored` | a feeding is stored without its duration | `port/app/resources.py` | caught | pending |  |
| `timer-kept` | a timer used for an entry is kept instead of deleted | `port/app/main.py` | caught | pending |  |
| `tag-last-used-kept` | tagging an entry does not update the tag's last_used | `port/app/core.py` | missed: the clock is frozen on both sides, so a tag's creation time and the time it is used are the same instant (pre-registered as missed) | pending |  |
| `page-size-50` | lists default to 50 items instead of 100 | `port/app/settings.py` | missed: no list in the corpus holds more than 50 rows (pre-registered as missed) | pending |  |
| `ordering-ignored` | ?ordering= is ignored on feedings | `port/app/resources.py` | caught | pending |  |
| `child-filter-ignored` | ?child= is ignored on diaper changes | `port/app/resources.py` | caught | pending |  |
| `no-event-on-delete` | deleting an entry queues no webhook event | `port/app/main.py` | caught | pending |  |
| `webhook-secret-read` | a webhook endpoint's secret is shown when it is read back | `port/app/resources.py` | caught | pending |  |
| `csrf-not-checked` | a cookie-authenticated POST without the CSRF header is accepted | `port/app/auth.py` | caught | pending |  |
| `expired-access-accepted` | a caregiver whose access expired can still use their key | `port/app/auth.py` | caught | pending |  |
| `feeding-index-missing` | the port's migration leaves out the index on feeding (child, start) | `port/migrations/versions/0001_schema.py` | caught | pending |  |
| `session-cookie-scripts` | the session cookie is set without HttpOnly | `port/app/main.py` | caught | pending |  |
| `future-weight-allowed` | a weight dated in the future is accepted | `port/app/resources.py` | caught | pending |  |
| `slug-ascii-only` | child slugs drop non-ASCII letters | `port/app/resources.py` | caught | pending |  |

`csrf-not-checked` patches the CSRF check where the port has it since port log entry 23 (the same mistake, a
different line).
