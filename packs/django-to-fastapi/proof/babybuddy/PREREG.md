# Pre-registration: django-to-fastapi, application `babybuddy`

Written before any port file exists and committed on its own. This is the pack's second application (card
`harness/contrib/pack/6-submit.md`, contrib.pack.28): the first, c4ffein/realworld-django-ninja with a psycopg port in
`examples/api-django-to-fastapi`, is proven and stays as it is. This one adds what the first does not have: Django REST
framework (ViewSets, ModelSerializers, django-filter, DRF permissions and authentication) on the original side, and an
ORM with migrations (SQLAlchemy 2.0 and Alembic) on the port side.

## Application

- Repository: https://github.com/babybuddy/babybuddy
- Commit: 6381dcef32ae1998d61ce6640b80c811ceb03e0a
- Licence: BSD-2-Clause, `LICENSE` at that commit ("Copyright (c) 2017 - 2022, Baby Buddy's Contributors")
- What it is and who uses it: a self-hosted application for caregivers to track a baby's sleep, feedings, diaper
  changes and growth; 2,971 stars, maintained (last push 17 Dec 2026), with Home Assistant ingress support in its own
  middleware (`babybuddy/middleware.py`); its REST API is the documented way for other applications to read and
  write entries
- Size: 18 DRF ViewSets registered on one router in `api/urls.py` (app-data, bmi, caregivers, changes, children,
  feedings, head-circumference, height, medication, notes, pumping, sleep, tags, temperature, timers with a `restart`
  action, tummy-times, webhook-endpoints, weight), plus `profile`, the API root and DRF's session login and logout
  (`/api/auth/`): about 100 operations. Django 5.2.17, djangorestframework 3.18.2, django-filter 25.2, django-taggit
  6.1.0 (`requirements.txt` at the pin)
- Candidates you looked at and why you did not use them:
  - sissbruecker/linkding (MIT, 11.5k stars, DRF): its bookmark create and check paths call
    `bookmarks/services/website_loader.py`, which fetches the bookmarked page over the network, so a run is not
    offline and not repeatable without patching the original.
  - healthchecks/healthchecks (BSD-3-Clause, 10.6k stars): its API is plain Django views, not DRF; this pair needs
    the DRF layer the first application does not have.
  - inventree/InvenTree (MIT, 8.2k stars, DRF): hundreds of endpoints, plugins and background workers; too large for
    one proof to cover what it claims.
  - gothinkster/django-realworld-example-app (DRF): no licence file, Django 1.10, no push since January 2022.
  - c4ffein/realworld-django-ninja: already the pack's first application, and Django Ninja, not DRF.

## Proof kind and setup

- Kind: api (`harness/contrib/pack-api.md`).
- Proof folder: `examples/api-django-to-fastapi-babybuddy/`, its own `proof.json` with `pack: django-to-fastapi` and
  `app: babybuddy`, so the ledger counts it as this pack's second application.
- Original: built in Docker from the pinned commit with its own pinned `requirements.txt` on Python 3.12, settings
  `babybuddy.settings.base`, PostgreSQL 17, the database created by Django's own migrations (which also create the
  `admin` account, the `read_only` and `caregiver` groups and their permissions). The original's code is not patched.
- Port: FastAPI with SQLAlchemy 2.0 (typed declarative models, sync sessions, psycopg 3) and Alembic. Chosen over
  SQLModel because the proof compares the database schema itself (table, column, type, nullability, index and
  constraint names): SQLAlchemy's `Table`, `Index` and `CheckConstraint` objects name every one of them, and Alembic
  migrations are the counterpart of Django's migrations (versioned, data migrations included), while SQLModel is a
  layer over the same SQLAlchemy that adds Pydantic models the port already has from FastAPI. The port's database
  is created only by the port's own Alembic migrations, never by Django's, and it keeps the original's tables so an
  existing Baby Buddy database can be served by the port.
- Accounts: `admin` from the original's migration (the port creates it in its own migration); a read-only and a
  caregiver account made by the rig before each run with the original's `manage.py createuser` command and with the
  port's own command of the same name and options (the port carries that management command too). API keys are read
  through `GET /api/profile` after a session sign-in, as a user would, and caregivers made through
  `POST /api/caregivers` get theirs in that answer.
- Clock and random values, the same on both sides: both are Python, so one `sitecustomize.py` of the proof folder is
  put on both sides' `PYTHONPATH`. It freezes the clock at one instant (with the `time-machine` package) and makes
  `random.seed()` without an argument use a fixed seed, so durations, "not in the future" checks and the random
  default colour of a tag repeat from run to run. The corpus sends dates and times before that instant.
- Hosted on a GitHub runner; local runs on a Mac with the original and the port in `uv` virtual environments and a
  private PostgreSQL 17, under the Mac heavy lock.

## What will be compared

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| R1 | Session sign-in and sign-out, CSRF, cookies | `POST /api/auth/login/` with a form and a CSRF cookie; `POST /api/auth/logout/`; unsafe API requests by cookie with and without `X-CSRFToken`; wrong password is not sent (see "Not compared") | session and CSRF cookies with their attributes (`normalise.cookies` on), the 302 and its `Location`, DRF's "CSRF Failed" 403 |
| R2 | Token authentication | `Authorization: Token <key>` for the admin, a read-only account and caregivers; a wrong key; a caregiver whose access expired; a deactivated caregiver | DRF's 401 and 403 answers and their texts, the access check Baby Buddy adds to DRF's token class |
| R3 | Children | create, list, get by slug, PATCH, PUT, delete; a Unicode name; a duplicate name | slugs (`slugify(allow_unicode=True)`), `lookup_field = "slug"`, the unique slug answer |
| R4 | Timed entries: feedings, sleep, tummy-times, pumping | create with start and end, with a timer instead, overlapping another entry, end before start, longer than 24 h, in the future, missing fields; PATCH; delete | model `clean()` run from the serializer, duration stored, a consumed timer deleted, the overlap error text |
| R5 | Point entries and growth: changes, notes, temperature, medication, weight, height, head-circumference, bmi | create, list with filters (`child`, dates, `tags`), PATCH, delete; future dates; choice fields with a wrong value | DRF field errors, `ChoiceField` texts, float and date rendering |
| R6 | Tags and tagging | entries with `tags`, `GET /api/tags`, create and PATCH a tag, accounts without the tag permissions | taggit's tables, `last_used`, the default colour, the permission texts for tags |
| R7 | Timers | create (with and without child or user), list, PATCH another user's timer, `PATCH /api/timers/{id}/restart/` | owner rules, `PermissionDenied` texts, the restart action |
| R8 | Caregivers, profile, app-data, webhook endpoints | admin creates, lists and deactivates caregivers; `GET /api/profile`; app-data create, duplicate key, PATCH; webhook endpoints with and without a secret | one-time `api_key` and `secret` in the create answer only, the conflict answer, `access_expires` |
| R9 | Lists | `limit` and `offset`, `ordering` (allowed and unknown fields), filters with bad values, empty lists, the API root | `LimitOffsetPagination` envelope and its `next` and `previous` links, django-filter's answers |
| R10 | Errors | unknown ids and slugs, wrong methods (PUT is not in Baby Buddy's permission map), malformed JSON, unknown routes under `/api/` | DRF's 404, 405 and parse error bodies, Django's 404 for an unknown route |
| R11 | Database rows | logical tables for every core table, taggit's tables, users, group membership, auth tokens, app-data, webhook endpoints and the webhook outbox (`webhooks_webhookevent`) | what each request stores, including the events queued for delivery |
| R12 | Database schema | a logical table over `information_schema.columns` (table, column, type, length, nullable, default kind) and one over the index and constraint catalogue (table, name, kind, columns) of the `public` schema, leaving out only each side's migration bookkeeping table (`django_migrations`, `alembic_version`) | the port's Alembic migrations must build the original's schema, so the port can serve an existing database |
| R13 | Access matrix | every GET endpoint, and isolated write trials, as anonymous, read-only, caregiver and admin | DRF model permissions per group: no door opened |

## Pass criteria

- Every item of the report passes at the project's default thresholds (`failOn: any`); no waiver.
- The noise floor (one extra run of the original, the default) is measured and reported as it is; before the first port
  file the original is run against a second copy of itself with the same corpus, and that A/A result is recorded in
  the proof folder's README.
- At least 12 planted defects, run one at a time with `scripts/api-proof/mutants.mjs`, each with its expected result
  written below before the port exists, and each reported as caught or missed with the reason. Planned:

| Id | Defect | Expected |
|---|---|---|
| `caregiver-deletes-child` | the caregiver group may delete a child | caught: access matrix, door opened |
| `read-only-writes` | a read-only account may create a feeding | caught: access matrix, door opened |
| `overlap-allowed` | a sleep entry that overlaps another one is accepted | caught: 201 against 400 |
| `duration-not-stored` | a feeding is stored without its duration | caught: database row and body |
| `timer-kept` | a timer used for an entry is not deleted | caught: database row |
| `tag-last-used-kept` | tagging an entry does not update the tag's `last_used` | missed: the clock is frozen, so the creation time and the tagging time are the same instant |
| `page-size-50` | lists default to 50 items instead of 100 | missed: no list in the corpus holds more than 50 rows |
| `ordering-ignored` | `?ordering=` is ignored on feedings | caught: list order |
| `child-filter-ignored` | `?child=` is ignored on diaper changes | caught: count and results |
| `no-event-on-delete` | deleting an entry queues no webhook event | caught: outbox rows |
| `webhook-secret-read` | a webhook endpoint's secret is shown when it is read back | caught: field added |
| `csrf-not-checked` | a cookie-authenticated POST without the CSRF header is accepted | caught: 201 against 403 |
| `expired-access-accepted` | a caregiver whose access expired can still use their key | caught: 200 against 401 or 403 |
| `feeding-index-missing` | the port's migration leaves out the index on feeding (child, start) | caught: schema table |
| `session-cookie-scripts` | the session cookie is set without `HttpOnly` | caught: cookie attributes |
| `future-weight-allowed` | a weight dated in the future is accepted | caught: 201 against 400 |
| `slug-ascii-only` | child slugs drop non-ASCII letters | caught: slug values |

- A hosted run on a GitHub runner, and the ledger run from `main` only when every item passes.

## Not compared

- Everything outside `/api/`: the HTML site, the dashboards and reports, the Django admin, import and export, the
  Home Assistant ingress handling and reverse-proxy authentication.
- `GET /api/schema` (the OpenAPI document), `OPTIONS` answers (DRF metadata) and the browsable API (the original only
  renders JSON at this pin, `DEFAULT_RENDERER_CLASSES`).
- The HTML of `GET /api/auth/login/` and of a failed sign-in, and django-axes lockouts after failed sign-ins.
- Image uploads (`Child.picture`, `Note.image`) and their thumbnails: no multipart request is sent.
- Delivering queued webhook events (`manage.py deliver_webhooks`, run outside requests): only the queued events in the
  database are compared, not the HTTP calls a delivery run makes.
- Languages other than English and time zones other than the default (`UTC`): no account changes its settings,
  because the API has no endpoint for them.
- Load, latency and concurrent requests (the corpus is sequential); the race handling in `AppDataViewSet` and the
  timer row locks are not reached.
- The original on another database: only PostgreSQL.

## Amendments

- 17 Dec 2026, while building the rig, before any port file: the read-only and the caregiver account cannot read
  `GET /api/profile` (the original answers 403: neither group has `babybuddy.view_settings`), so they cannot get
  their API key through the API. The rig writes one fixed key for each into `authtoken_token` on both sides after
  `createuser`. The admin's key is still read from `/api/profile` after a session sign-in, and caregivers made with
  `POST /api/caregivers` still get theirs in that answer. Both accounts still sign in with a session cookie in R1.
- 17 Dec 2026, same: the original builds absolute URLs (the API root, a list's `next` and `previous`) from the `Host`
  header, and the judge runs the two sides at two addresses. Each side therefore answers behind the same small proxy
  of the proof folder (`rig/hostproxy.py`), which sends `Host: babybuddy.test`, as a deployment behind a proxy with one
  public name does. The URLs are compared in full, not masked.
- 17 Dec 2026, same: added to R11 and R12, nothing removed: the access log django-axes writes on every successful
  sign-in (`axes_accesslog`), the permissions and group permissions, the nap settings (`dbsettings_setting`), the
  percentile tables (counts and sums), the sequences of the schema, and a count of signed-in sessions. R10's unknown
  routes and a duplicate child's name are answered by Baby Buddy's own HTML error pages; they are compared as text.
- 18 Dec 2026, before the port was proven: the full A/A run (local, 242 requests and 656 probes, the matrix with
  isolated writes, one noise run) passed 1021 of 1021 items, but its noise floor was 14 of 898 requests, all on
  tag colours: Python's random generator is seeded once per process and the second run continued the sequence. The
  rig now restarts a side's process whenever a new pass of that side begins, so each pass draws from the seed again.
  No criterion changed.
- 18 Dec 2026, after the port's first hosted run (50126061060), which the hosted job's 45 minute limit stopped during
  the noise pass: each pass spent 13 to 15 minutes in the access matrix's 156 isolated write trials, because each
  trial replays the corpus up to its endpoint's first request (22,416 replayed requests a pass). The corpus is
  reordered, nothing removed and no request changed in what it sends: the caregiver, app-data, webhook-endpoint,
  error and sign-out sections come right after the children; the first request of each write endpoint is moved up to
  just after the request that captures what it needs (`hoist_first_writes` in `corpus/make_config.py`); three
  literal slugs became captured slugs. 8,220 replayed requests a pass. One webhook endpoint now stays active from
  there to the end, so every later write also queues its event (more of R11, not less). The run had compared the
  first two passes; no result of it is used.
- 18 Dec 2026, correcting the amendment above: the reorder also added one request (243 in all):
  `webhook-endpoints/create-temporary`, an endpoint made only to be deleted, so `hook_1` can stay active; the delete
  request now targets it. Children and tags are addressed by captured slugs (five requests). A replay of the original
  in the old and the new order (local) gives the same status for every request but two: `head-circumference/patch`
  (404 before, because its capture name had a `-` and was never substituted; 200 now) and the new request. The
  duplicate-tag request names a tag that still exists at that point (`Doctor visit`), so it still answers 400.
- 18 Dec 2026, stricter, after a review of the first full local proof: the comparison now also covers every header
  Baby Buddy's middleware adds (`Vary`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`,
  `Cross-Origin-Opener-Policy`, `Content-Language`, `Cache-Control`, `Expires`), in `normalise.headers`. Before, only
  `Content-Type`, `WWW-Authenticate`, `Allow` and `Location` were compared; the port did not send the others.
- 18 Dec 2026, correcting the wording of the first two entries and of this file's header: "before any port file"
  means before any port file was committed or run. Port files existed uncommitted on the lane's disk while the rig
  and the corpus were written; none was run against the original before the pre-registration was merged, and the
  first commit with a port file came after it (`rwa pack done` checks the order in git).
