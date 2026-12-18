# Example: Baby Buddy, Django REST framework to FastAPI with SQLAlchemy and Alembic

A FastAPI port of the REST API of [Baby Buddy](https://github.com/babybuddy/babybuddy) (BSD-2-Clause, commit
`6381dce`), the second application of the [`django-to-fastapi`](../../packs/django-to-fastapi) pack, proven by
`rwa prove api` on a GitHub-hosted ubuntu runner.

| old | new | items passing | findings (high / medium / low) | noise floor |
|---|---|---|---|---|
| Django 5.2.17 + Django REST framework 3.18.2 + django-filter + django-taggit, gunicorn, PostgreSQL 17 (Python 3.12) | FastAPI 0.168 + SQLAlchemy 2.1 + Alembic 1.20, uvicorn, the same schema | 1024 of 1024 (verdict `pass`) | 0 / 0 / 0, no waiver | 0 of 901 requests differ between two runs of the original |

The report is [results/proof-report.v0.json](results/proof-report.v0.json), the board
[results/report.html](results/report.html), the agent file `results/findings.json`. Hosted run 50161914860 (a preview from the pull request's branch) produced them; the ledger run from `main`, 50188302219, gave the same 1024 of 1024. Pre-registration, port
log and planted defects: [packs/django-to-fastapi/proof/babybuddy](../../packs/django-to-fastapi/proof/babybuddy).

## What is compared

1024 items: 243 requests, 658 generated probes, 89 access-matrix rows and 34 database items. 243 requests (`corpus/make_config.py` writes `babybuddy.api.json`) and the generated probes, sent by the admin, a
read-only account, a caregiver, caregivers made through the API and anonymous clients: session sign-in and sign-out
with CSRF cookies, API keys, all 18 ViewSets, lists (pagination, ordering, filters), errors, Django's own HTML pages.
Status, body, cookies (with their attributes) and 12 headers, including every header the middleware adds. The access
matrix sends each endpoint's first request anonymously and as the two roles, writes in isolated trials. The database:
33 logical tables and a count of sessions, among them the webhook outbox, users, groups and permissions, API keys,
the access log, and four tables over PostgreSQL's catalogue (columns, indexes, constraints, sequences), so the port's
Alembic migrations must build the original's schema. No waiver.

Before the port, the original against a second copy of itself (local): first 4 differing items, all absolute URLs
naming each side's address (hence `rig/hostproxy.py`, which sends `Host: babybuddy.test` on both sides); then 1021 of
1021 items with a noise floor of 14 of 898 requests, all tag colours (a seeded generator continued between passes);
after the rig restarted a side at the start of each pass, 0 of 901.

## How the port was made

`sqlacodegen` over a database the original's migrations built gave the SQLAlchemy models (`port/app/schema.py`),
Alembic's autogenerate the schema migration (`port/migrations/versions/0001_schema.py`), and the original's
migration data a data migration (`0002_data.py`). DRF's view order, field messages, pagination, ordering and filters
are written out in `port/app/drf.py` and `port/app/main.py`; Django's sessions, CSRF, password hashes and signing in
`port/app/compat.py` and `port/app/auth.py`; the model rules and the webhook outbox in `port/app/core.py`; each
ViewSet as data in `port/app/resources.py`. FastAPI's own validation and error bodies are not used. The port log
(26 entries) says what each run found.

## Can the proof fail? Seeded defects

Seventeen planted mistakes, one at a time (hosted run 50161922038): 16 caught, among them a door opened by a wrong
group permission, an overlapping sleep accepted, a missing index in the Alembic migration, a session cookie without
`HttpOnly`, an unchecked CSRF token, a webhook event not queued and a secret read back. One missed, as pre-registered:
a tag's `last_used` not updated (the clock is frozen). Table: [packs/django-to-fastapi/proof/babybuddy/DEFECTS.md](../../packs/django-to-fastapi/proof/babybuddy/DEFECTS.md),
raw result `results/mutants.json`.

## Reproduce

In CI: Actions tab, workflow "API proof (hosted)", `pair` = `django-to-fastapi-babybuddy`; planted defects: "API seeded
defects (hosted)", `pair` = `api-django-to-fastapi-babybuddy`. Locally, with Docker:

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-django-to-fastapi-babybuddy out
```

The port's unit tests (values made by Django): `cd port && SECRET_KEY=rwa-test-secret python -m unittest discover tests`.

## Limits

JSON API only, PostgreSQL on both sides, sequential requests, the clock frozen at one instant. Not compared: the HTML
site, the admin, `/api/schema`, `OPTIONS`, the sign-in form page and failed sign-ins, uploads, webhook delivery, other
languages and time zones. The full list is in
[packs/django-to-fastapi/proof/babybuddy/README.md](../../packs/django-to-fastapi/proof/babybuddy/README.md). Nothing
here says FastAPI is faster or better than Django.

The port reproduces BSD-licensed code of Baby Buddy, Django, Django REST framework, django-filter and django-taggit
(`port/LICENSE-original`).
