# Port log: django-to-axum

Written while porting. Runs marked "local" ran the pinned original (with the proof folder's side-effect patch) on
Python 3.12 from a `uv` virtual environment with Django's own migrations, against the port's release build, each with
its own database in a private PostgreSQL 17, with `rwa`'s SMTP and HTTP sinks; hosted runs are named by their id.

## What I read

- The original at its pin: `config/urls.py` (NinjaAPI and its four exception handlers), `apps/*/api.py`,
  `apps/*/schemas.py`, `apps/*/models.py`, `helpers/`, and the fixture patch `django-patches/0001-side-effects.patch`.
- `examples/api-django-to-fastapi/port/app` (the FastAPI port proven 454 of 454 against the same original), its
  `MAPPING.md`, and the original's recorded answers in that proof's hosted artifact (`exchanges/old.jsonl`).
- `packs/express-to-axum` and `packs/spring-to-axum` (rules `build.*`, `routing.*`).

## Log

1. **The oracle before the code.** The error answers of the original in the recorded exchanges have 35 distinct shapes;
   the 422s are pydantic 2 messages grouped by the last element of the error location (`Field required`, `Input should
   be a valid string`, `Input should be a valid list`, `can't be blank`, `is invalid`, `must be at least 8 characters
   long`, `Input should be a valid integer, unable to parse string as an integer`). The port writes them literally at
   the same decision points. Rules `ninja.01` to `ninja.05`.
2. **Authentication runs before the body is read.** `PUT /api/articles/some-slug` without a token answers 401 for
   `{not json`, `null` and `{}` alike (recorded exchanges); a garbage token on a required route is Django's HTML 500,
   on an optional route it is anonymous. Rules `auth.03`, `routing.03`.
3. **Axum's `Allow`, again.** The method-not-allowed fallback still gets Axum's own `Allow`; Django's view answers
   `Method not allowed` with the pattern's methods joined by `, `. The fallback leaves Django's value in a private
   header and an outer layer puts it in place (the same trap as express-to-axum `routing.05`). Rule `routing.02`.
4. **A local oracle instead of guessing.** Django 5.2 needs Python 3.10 or newer; `uv` built a Python 3.12
   environment with the pinned dependencies on this machine, so every rule could be checked against the original
   itself (for example: the domain of an email is lower-cased, `U1@Example.COM` registers as `U1@example.com`).
   Rule `ninja.04`.
5. **The scaffold copied another port's files.** `rwa new proof --from api-django-to-fastapi` copied the FastAPI
   port's `MAPPING.md`, its Python planted-defect patches and its 9 `fx-*` requests inline. The first two were
   removed; the requests are imported from that config with `examples/adapters/config-requests` (they were
   byte-identical), as PREREG says. Not a rule: tooling.
6. **First local run: 454 of 454, noise 0 of 401**, with 12 mails and 16 webhook calls on each side, identical. No
   finding had to be fixed; the FastAPI port was a precise map, and every rule here was read in it, in the original,
   or in the recorded answers.
7. **`rsa` kept out of `Cargo.lock` from the start** (`sqlx-core` and `sqlx-postgres`, express-to-axum `build.07`).
   Rule `build.01`.

## Turned into rules

- `ninja.01` to `ninja.05`: from entries 1 and 4
- `auth.03`, `routing.03`: from entry 2
- `routing.02`: from entry 3
- `build.01`: from entry 7

## Not turned into rules

- Entry 5: a scaffold detail, reported to the maintainers in the pull request instead.
- Entry 6: a result, not a rule.
