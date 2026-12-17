# Example: Django Ninja to FastAPI (RealWorld), API mode

A FastAPI (Python 3.12, psycopg 3, pydantic 2, PostgreSQL) port of the Django Ninja RealWorld backend
[c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja) (MIT, commit `33b88f1`, Django
5.2.1, django-ninja 1.4.1, jwtninja 1.1.0), written by an agent following the
[`django-to-fastapi` pack](../../packs/django-to-fastapi) and checked with `rwa prove api`. Run on 17 Dec 2026 on a
Linux box with Docker.

| | |
|---|---|
| requests per run | 401 (166 RealWorld Bruno collection and requests written for side effects, 235 generated probes) |
| items passing | 454 of 454 (401 requests, 46 endpoint access rows, 7 database items) |
| counted findings | 0 high, 0 medium, 0 low; no waiver was needed |
| noise floor | Django differs from itself on 0 of 401 requests |
| compared | responses, 6 logical DB tables and 2 named checks, mail and webhook sinks, access matrix (anonymous, a second user, as written) with isolated write trials |
| side effects seen | 28 on each side (mails and webhook calls), identical |

Board: [report.html](results/report.html). Agent file: [findings.json](results/findings.json). Decisions:
[MAPPING.md](MAPPING.md). Unit tests (no database): `docker run --rm rwa-df-new python -m unittest discover -s tests`
after `rig/rig.sh build-new`.

## What is different from the Express port of the same app

The original, the corpus, the fixture patch and the numbers are the same as in
[api-django-express](../api-django-express). What changes is the target:

- The original is Python and so is the port, so the pydantic input schemas are the original's: the validation
  messages, the `{"errors": ...}` grouping keys and the odd union keys (`str`, `_Empty`) come from pydantic itself.
  Two Ninja behaviours are written out in `port/app/ninja_compat.py` (`DjangoGetter`, body parsing regardless of
  content type); the Express port needs about 300 lines of validation code for the same result.
- Tokens come from PyJWT and passwords from `hashlib.pbkdf2_hmac`, so the unit tests that compare a Django token and a
  Django hash pass on the first run.
- FastAPI differs from Ninja in routing: Starlette tries every route of a path in turn, Django takes the first path
  that matches. `PUT` and `DELETE` on `/api/articles/feed` need a shadow route (rule `routing.02`).
- Handlers are `def`, not `async def`: a 1,000,000 round PBKDF2 hash inside `async def` would stall the event loop.

## Residuals, honestly

- No finding is open and no waiver exists. That is a statement about this corpus: one Bruno collection plus 11
  requests of mine plus generic probes. The probes found no difference, which is a result, not a guarantee.
- Not measured: CORS headers (the corpus sends no `Origin`), the jwt-ninja `/auth/*` router, `/docs`, the admin site,
  concurrency, timing, `Allow` header order (the port sends it sorted; the config leaves it out of the compared headers).
- The port does not use Django, so the original's `HEAD`, `OPTIONS` and trailing-slash behaviour was copied by hand
  (decisions in MAPPING.md); any request shape the generated probes do not reach could still differ.
- One corpus, one pair, JSON only. Jobs, uploads, scheduled work and websockets do not exist in the sample.
- The Django side runs `runserver --noreload` with the fixture patch and an environment override for token lifetime. It
  is the original code, not a production deployment. A full run takes about 70 minutes, mostly because each
  registration costs a 1,000,000 round hash on the Django side.

## Planted defects

[planted/](planted) holds four small patches against the port (mail to the wrong person, webhook without slug, comment
hard delete, article delete without an owner check). `PLANT=<names> rig/rig.sh build-new` seeds them into the port
image; the report is in [results/planted-bugs](results/planted-bugs) (see the note there).

## Reproduce

From the repository root, with Docker (the Django app and the spec collection are cloned at their pinned commits):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-django-to-fastapi out
```

`rig/rig.sh fetch` clones the Django source and applies [the fixture patch](django-patches/README.md). The contract is
in [docs/api-proofs.md](../../docs/api-proofs.md). Ports: Django 18221, FastAPI 18222, PostgreSQL 15221, containers
`rwa-df-*`.

Planted defects: `PLANT=mail-to-wrong-person,comment-hard-delete rig/rig.sh build-new`, then
`rwa prove api --config planted-bugs.api.json` (with `PAIR_DIR` and `RIG_DIR` set as `scripts/api-proof/run.sh` does).
