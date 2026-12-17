---
when: phase=port|fix, mode=api, area=handlers|validation|serialization
level: must
check: G16
evidence: examples/api-flask-to-axum/port/src/marsh.rs
---
# webargs 5 and marshmallow 2 in Rust

The original validates nothing by hand: `use_kwargs(schema)` loads the body with a strict marshmallow 2 schema and
passes the result to the view as keyword arguments. Read each library at the pinned version in the original's
environment (`requirements.old.txt`); the texts never reach the client, but the status decides every probe.

| id | Flask | Axum | Why |
|---|---|---|---|
| marsh.01 | `parse_json` reads the body only for `application/json` or `application/*+json`; bad JSON or bad UTF-8 is `abort(400)`; an empty body is missing | read the raw bytes (`Bytes`), check the mimetype yourself, 400 page on a parse error | Axum's `Json` answers 415 or 422 first (10 `body-bad-json` probes). |
| marsh.02 | the schema's `pre_load` does `data = data['user']` | anything that is not an object holding an object under the key is the 500 page | `{}`, `null`, a missing or wrong content type: 40 probes are 500 in the original. |
| marsh.03 | a wrong-typed or `null` field is a `ValidationError` (strict): the 422 page | collect validation errors over all fields, then 422; an exception (500) wins over them | `Nested` fields (`user`, `article`, `author`): `null` is 422, anything else 500. |
| marsh.04 | `make_user` drops a falsy `email` or `image` before loading | drop `""`, `null`, `0`, `false`, `[]` and `{}` for those two keys, then load | Register without an email is then a missing argument: 500, not 422 (`errors-auth/02`; seeded defect `empty-email-validated`). |
| marsh.05 | the view's signature: `register_user(username, password, email, **kwargs)`, `make_article(body, title, description, tagList=None)` | a missing required argument or an unexpected one is the 500 page, after loading | `slug` or `createdAt` in a create body is a `TypeError`. |
| marsh.06 | `Email`, `Url`: marshmallow 2.21's regular expressions | the same patterns in `regex` with `(?i)` and `\z` for Python's `\Z` | `\w` and `\d` are Unicode in both. The `idna` retry for a non-ASCII domain is not ported (not covered). |
| marsh.07 | `DateTime` without dateutil (`utils.from_iso`): the ISO pattern, then `strptime('%Y-%m-%dT%H:%M:%S')` | the same two steps; a space instead of `T` passes the pattern and fails `strptime`: 422 | The FastAPI port of this original accepts the space; the library does not (PORT-LOG entry 5). |
| marsh.08 | `Integer`: `int(value)` | Python's `int()`: whitespace, underscores, a string, a float truncated, `true` is 1 | `?limit=abc` is 422, `?limit=-1` is SQLite's "no limit" (seeded defect `negative-limit-clamped`). |
| marsh.09 | `use_kwargs` for query arguments looks in the query string, then the form, then the JSON body | each field from the query first; read the body only for a field the query lacks | Bad JSON in a GET body is a 400 only when a field had to be read from it. |

Calibrated: webargs 5.5.3, marshmallow 2.21.0, serde_json 1.
