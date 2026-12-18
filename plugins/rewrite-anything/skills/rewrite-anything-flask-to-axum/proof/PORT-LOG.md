# Port log: flask-to-axum

Written while porting. Runs marked "local" ran the pinned original on Python 3.12 from a `uv` virtual environment with
the dependency set of `examples/api-flask-to-fastapi/rig/requirements.old.txt` (gunicorn, one worker, its own SQLite
file) against the port's release build with its own SQLite file; hosted runs are named by their id.

## What I read

- The original at its pin: `conduit/app.py`, `settings.py`, `exceptions.py`, `database.py`, `extensions.py`, and the
  `models.py`, `serializers.py` and `views.py` of `user/`, `profile/` and `articles/`.
- The libraries in that environment: `webargs/core.py` and `flaskparser.py` (5.5.3), `marshmallow/fields.py`,
  `validate.py`, `utils.py` (2.21.0), `flask_jwt_extended/view_decorators.py`, `tokens.py`, `utils.py`,
  `default_callbacks.py` (3.24.1), `jwt/api_jws.py`, `api_jwt.py`, `utils.py` (PyJWT 1.7.1), `slugify/__init__.py`.
- `examples/api-flask-to-fastapi/port/app` (the FastAPI port proven 541 of 541 against the same original) and
  `packs/flask-to-fastapi/mappings/behaviour-to-keep.md`; the original's recorded answers in the ledger run
  49856817020 (artifact `api-proof-flask-to-fastapi`, `exchanges/old.jsonl`).
- `packs/django-to-axum`, `packs/spring-to-axum` (a SQLite original) and `stacks/rust/ARRIVING.md`.

## Log

1. **The oracle before the code.** The 518 recorded answers of the original have 11 distinct error answers: 107
   Werkzeug HTML pages (400, 404, 405, 422, 500), `InvalidUsage` JSON (404, 422) and flask-jwt-extended's `{"msg": ...}`
   (401, 422). The port writes each one at the same decision point. Rules `routing.03`, `auth.02`.
2. **The original's SQL, from the original.** A wrapper app that sets `ProdConfig.SQLALCHEMY_ECHO = True` before
   `create_app` logged every statement for a register, create, follow, favorite, list, comment and update. The lists
   have no `ORDER BY`, and the `?favorited=` list is `FROM users, article JOIN ...` (a cross join). The port sends those
   statements as logged. Rules `data.03`, `data.04`, `data.05`.
3. **Another port is not the oracle.** The FastAPI port answers `user_loader returned None for <id>` and refuses a
   token without `jti`; flask-jwt-extended 3.24.1 answers `Error loading the user <id>` (`default_user_loader_error_callback`)
   and sets a missing `jti` to `None`. The corpus reaches neither; the port follows the library. Rule `auth.04`.
4. **The Authorization header is split on commas first** (`_decode_jwt_from_headers`): a blank field is an
   `IndexError` (500), `Token a, Token b` takes the first. Read in the library, not reached by the corpus. Rule `auth.01`.
5. **`DateTime` without dateutil.** dateutil is not installed in the original's environment, so marshmallow 2 uses
   its regex and then `strptime('%Y-%m-%dT%H:%M:%S')`: `2020-01-02 03:04:05` passes the regex and fails `strptime`
   (422). The FastAPI port accepts it. Checked in the environment. Rule `marsh.07`.
6. **sqlx turns foreign keys on; Python's sqlite3 does not.** With `PRAGMA foreign_keys=ON`, inserting into
   `followers_assoc` fails with `foreign key mismatch - "followers_assoc" referencing "userprofile"` (its foreign keys
   point at the non-unique `userprofile.user_id`), checked with the `sqlite3` shell on the original's DDL. The port sets
   `foreign_keys(false)` before the first run. Rule `data.02`.
7. **bcrypt 5 refuses a password over 72 bytes** (`ValueError: password cannot be longer than 72 bytes`, for
   `hashpw` and for `checkpw` with a stored hash), checked in the environment; the `bcrypt` crate truncates instead.
   The port answers the 500 page for both. Rule `auth.06`.
8. **First local run: 541 of 541** with probes, no noise run, the one inherited waiver
   (`corpus-cascade-both-sides`). No finding had to be fixed: the rules above were read in the original, its
   libraries or its recorded answers before the run.
9. **The local reset script passed `sqlite://` plus an absolute path** (three slashes), which the port read as a
   relative path and could not open. The rig passes SQLAlchemy's form (`sqlite:////data/axum.db`); the script was
   fixed. Not a rule: a mistake in my local script.
10. **The stricter header comparison (#502) found the CORS headers missing.** The re-judge (hosted run 50185308964)
   showed `access-control-allow-origin: http://0.0.0.0:4000` and `vary: Origin` on 504 of 541 original answers, none
   on the port. Read in the original: `cors.init_app` on three blueprints with the eight origins of
   `CORS_ORIGIN_WHITELIST`; read in flask-cors: `always_send` answers a request without `Origin` with the sorted
   list, of which `set_cors_headers` keeps the first. The 37 answers without them are Werkzeug's routing 404/405
   pages and the unknown-route probe, which no blueprint sees. Rules `headers.01`, `headers.02`.

## Turned into rules

- `routing.03`, `auth.02`: from entry 1
- `data.03`, `data.04`, `data.05`: from entry 2
- `auth.04`: from entry 3
- `auth.01`: from entry 4
- `marsh.07`: from entry 5
- `data.02`: from entry 6
- `auth.06`: from entry 7
- `headers.01`, `headers.02`: from entry 10

## Not turned into rules

- Entry 8: a result, not a rule.
- Entry 9: a local script mistake; the rig was right.
