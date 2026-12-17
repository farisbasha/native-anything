# Proof: application `babybuddy`

Baby Buddy's REST API (Django REST framework) ported to FastAPI with SQLAlchemy and Alembic:
[examples/api-django-to-fastapi-babybuddy](../../../../examples/api-django-to-fastapi-babybuddy). Pre-registration:
[PREREG.md](PREREG.md), port log: [PORT-LOG.md](PORT-LOG.md), planted defects: [DEFECTS.md](DEFECTS.md).

Status comes from the proof ledger, not from this file: this application counts once a run from `main` with
`app: babybuddy` is on it.

## Result

RESULT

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
