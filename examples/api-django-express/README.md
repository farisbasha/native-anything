# Example: Django Ninja to Express (RealWorld), API mode

An Express (TypeScript, Knex, PostgreSQL) port of the Django Ninja RealWorld backend
[c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja) (MIT, commit `33b88f1`, Django
5.2.1, django-ninja 1.4.1, jwtninja 1.1.0), written by an agent following the
[`django-to-express` pack](../../packs/django-to-express), and checked with `rwa parity api`. Run on 16 Dec 2026 on a
Linux box with Docker.

| | |
|---|---|
| requests per run | 401 (166 RealWorld Bruno collection and requests written for side effects, 235 generated probes) |
| items passing | 454 of 454 (401 requests, 46 endpoint access rows, 7 database items) |
| counted findings | 0 high, 0 medium, 0 low; no waiver was needed |
| noise floor | Django differs from itself on 0 of 401 requests |
| compared | responses, 6 logical DB tables and 2 named checks, mail and webhook sinks, access matrix (anonymous, a second user, as written) with isolated write trials |
| side effects seen | 12 mails and 16 webhook calls on each side, identical |

Board: [report.html](results/django-vs-express/report.html). Agent file: [findings.json](results/django-vs-express/findings.json).
Decisions: [MAPPING.md](MAPPING.md).

## How it got there

The port was written from reading the Django source and from sending well over a hundred requests to the running original
before the first replay (failing requests included: no body, bad JSON, a wrong type, a negative `limit`, a garbage
token). The first full replay then passed. That is less dramatic than it sounds: the original answers many bad
requests with Django's own HTML pages, and the cheap way to match them was to ask it, not to guess. The pass does
not mean the corpus is easy: 29 of the 401 requests are HTML 500 answers on both sides, 78 are 404s, 47 are 422s.

The fast loop (166 requests, no probes, no noise run) found one rig problem, not a port problem: the fixture
requests that send mail or a webhook returned 500 on both sides because the reset truncated the tables but did not
recreate the containers, whose sink ports change on every run. The rig now runs `docker compose up -d` after a
truncate, which recreates a container only when its environment changed. The fixture addresses use `fixture.dev`
because email-validator refuses special-use domains such as `.test`.

## What is different from the Laravel example

- Django's own error pages are part of the contract: HTML 404, HTML 405 (`Method not allowed`) and HTML 500. The port
  sends the same pages. See D5 in [MAPPING.md](MAPPING.md).
- The schema is Django's, table names included, so the port can adopt a Django database and its token sessions.
- Passwords are PBKDF2 (Django 5.2: 1,000,000 iterations), tokens are PyJWT HS256 plus a `jwt_ninja_session` row per
  token. A test checks a hash and a token made by Django.
- A full run is slow (about 70 minutes with a noise run): each registration costs a 1,000,000 iteration hash on the
  Django side, and the access matrix does one reset per write trial.

## Residuals, honestly

- No finding is open and no waiver exists. That is a statement about this corpus: one Bruno collection plus
  11 requests of mine plus generic probes. The probes found no difference, which is a result, not a guarantee.
- Not measured: CORS headers (the corpus sends no `Origin`), the jwt-ninja `/auth/*` router, `/docs`, the admin site,
  concurrency, timing, `Allow` header order (OLD builds it from a Python set; the config leaves `allow` out of the
  compared headers and the port sends it sorted).
- Not ported on purpose: IDNA e-mail domains and quoted local parts (`src/email.ts`), pydantic types the API does not use.
- Two comparator limits worth knowing: an HTML body is compared as text, so a change in a Django page would show, but
  nothing checks that Django's page is what a browser should see. Random values (the 8 hex characters of a duplicate
  slug, session ids, salts) cannot be equal across runs; the report masks them.
- One corpus, one pair, JSON only. Jobs, uploads, scheduled work and websockets do not exist in the sample.
- The Django side runs `runserver --noreload` with the fixture patch and an environment override for token lifetime
  (decision D12). It is the original code, not a production deployment.

## Planted defects

[planted/](planted) holds four small patches (mail to the wrong person, webhook without slug, comment hard delete,
article delete without an owner check). [results/planted-bugs](results/planted-bugs) is the report with all four
applied; the numbers and which comparator caught what are in the table below.

## Reproduce

```bash
cd examples/api-django-express
export RIG_DIR=$PWD SPEC_DIR=$PWD/spec
git clone --depth 1 https://github.com/realworld-apps/realworld $SPEC_DIR   # read at run time, not vendored
rig/rig.sh up
npx rewrite-anything parity api --config django-vs-express.api.json
rig/rig.sh down && rig/rig.sh clean-images
```

`rig/rig.sh up` clones the Django source at the pinned commit and applies [the fixture patch](django-patches/README.md).
Port ports: Django 18103, Express 18104, PostgreSQL 15433, project name `rwa3`, containers `rwa3-*`.

Planted defects: `PLANT=mail-to-wrong-person,comment-hard-delete rig/rig.sh build-express`, then
`rwa parity api --config planted-bugs.api.json`.

Unit tests of the port (no database, no Docker): `cd express && npm ci && npm test`.

## Planted defects: result

With all four patches applied (planted-bugs config, 401 requests per side, no noise run) the report shows
40 high, 26 medium and 1 low finding (403 of 454 items pass) and catches each defect by a different comparator:

| planted | caught by |
|---|---|
| mail to the wrong person | sink: `effect-missing` (11) and `effect-extra` (5) on the follow requests (high): Django mails the followed author, the port mails the follower |
| webhook without `slug` | sink: `effect-payload` differs at `slug` (medium, 16 times) |
| comment hard delete | DB: `retention`, Django keeps 1 soft-deleted comment, the port keeps 0 (medium), plus a `duplicates` count (low) |
| article delete without owner check | access matrix: `door-opened`, other-user may DELETE (high, 3), plus 19 high `status` findings (204 against 403) and the follow-on `row-missing` articles (high, 2) |

The report was produced with the Django side unchanged and only the port patched; the unpatched port passes
the same corpus (454 of 454).
