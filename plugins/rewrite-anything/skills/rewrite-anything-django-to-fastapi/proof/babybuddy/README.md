# Proof: application `babybuddy`

Baby Buddy's REST API (Django REST framework) ported to FastAPI with SQLAlchemy and Alembic:
[examples/api-django-to-fastapi-babybuddy](../../../../examples/api-django-to-fastapi-babybuddy). Pre-registration:
[PREREG.md](PREREG.md), port log: [PORT-LOG.md](PORT-LOG.md), planted defects: [DEFECTS.md](DEFECTS.md).

Status comes from the proof ledger, not from this file. The run from `main` is on it: 50188302219, pass, 1024 of 1024,
entry `django-to-fastapi/2026-12-18-50188302219-babybuddy` (attested). Planted defects: 16 of 17 caught (run
50161922038, [DEFECTS.md](DEFECTS.md)).

## Result

Hosted run 50161914860 (GitHub-hosted ubuntu runner, the branch of the pull request judging itself, a preview):
1024 of 1024 items, 0 findings, no waiver; noise floor 0 of 901 requests. 243 requests, 658 probes, 89 access-matrix
rows (156 isolated write trials a pass), 34 database items (33 logical tables, among them the schema catalogue, and a
count of sessions). The same numbers locally (this Mac, `uv`, PostgreSQL 17). Report:
[results/proof-report.v0.json](../../../../examples/api-django-to-fastapi-babybuddy/results/proof-report.v0.json).

Hosted runs before this one: 50126061060 cancelled at the job's 45 minute limit (corpus reordered), 50139153339 every
answer a 502 from the proxy while a side started (rig fixed), 50146170596 974 of 1024 (port fixed, port log entry
23). Planted defects: [DEFECTS.md](DEFECTS.md).

## Not covered

- Everything outside `/api/`: the HTML site, dashboards and reports, the Django admin, import and export, the Home
  Assistant ingress handling and reverse-proxy authentication.
- `GET /api/schema`, `OPTIONS` answers (DRF metadata) and the browsable API.
- The sign-in form page (`GET /api/auth/login/`), a failed sign-in and django-axes lockouts. The port answers the form
  page and a failed sign-in with an empty page.
- Image uploads (`Child.picture`, `Note.image`) and their thumbnails.
- Delivering queued webhook events (`manage.py deliver_webhooks`): the port queues the same events; it has no delivery
  command.
- Other languages and time zones than the default: no account changes its settings through the API.
- Load, latency and concurrent requests; the race handling of `AppDataViewSet` and the timer row locks.
- The original on another database than PostgreSQL.
- Learned while porting: the clock is frozen on both sides, so anything that depends on time passing between two
  requests (a timer's running duration, `last_used` moving forward, session refresh after a day) is compared at one
  instant only.
