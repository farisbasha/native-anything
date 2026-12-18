---
when: phase=plan|port|fix, mode=api, area=routing|auth|errors|data|headers
level: must
check: review
evidence: https://github.com/c4ffein/realworld-django-ninja/tree/33b88f12b9d1b67bf26c330d5d293478fc97d797
---
# What the original does that a port must keep

Read in the original at its pin (`config/urls.py`, `config/settings.py`, `helpers/`, `apps/*/api.py`,
`apps/*/schemas.py`, `apps/*/models.py`) with the proof folder's side-effect patch, and proven on it by the three ports
of the same original (`examples/api-django-to-fastapi`, `api-django-express`, `api-django-to-axum`). Each row is
behaviour, not a Go mapping; the Go rules come from this pack's port log.

| id | The original | Why it matters |
|---|---|---|
| keep.01 | Django resolves the path to one URL pattern first; the view then answers 405 `Method not allowed` (HTML) with `Allow` for another method; an unknown path is Django's HTML 404 page for every method | A router that picks a route by method and path answers `PUT /api/articles/feed` from the `{slug}` route, where Django answers 405. |
| keep.02 | `MIDDLEWARE`: `SecurityMiddleware`, `XFrameOptionsMiddleware` and django-cors-headers add `X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `X-Frame-Options` and `Vary: origin` to every answer, the 404, 405 and 500 pages included | Compared on every response since #502 (`packs/django-to-axum/mappings/headers.md`). |
| keep.03 | `list_articles` has no `auth=` and reads the lazy `request.user`: `SessionMiddleware` adds `Vary: Cookie` to its answers, not to its 422 | 14 answers of `GET /api/articles` in the Axum proof. |
| keep.04 | `TokenAuth`: `Token <t>` or `Bearer <t>`; a missing header on a required route is 401 `{"errors":{"token":["is missing"]}}`, a bad token there an unhandled `APIError` (HTML 500); on a `pass_even` route any failure is anonymous | A JWT library's error mapped to 401 changes both. |
| keep.05 | Ninja parses `request.body` as JSON whatever the content type; validation errors are 422 `{"errors": {<last loc element>: [messages]}}` with pydantic's texts and the schemas' own (`can't be blank`, `is invalid`) | A port that refuses a form content type with 415 or that counts bytes for `max_length` differs. |
| keep.06 | Every write is autocommit except the article insert with its tags links (`transaction.atomic`); tags are created before it; deleting an article deletes its comments, tags links and favorites (Django's collector) | Rows after a failed insert or a delete. |
| keep.07 | `accounts_user_followers.from_user_id` is the followed user (`profile.followers.add(request.user)`) | Backwards, every follow and the feed are inverted. |
| keep.08 | Passwords are `pbkdf2_sha256` with 1,000,000 iterations (Django 5.2); each token gets a `jwt_ninja_session` row | The users table and the named check `sessions`. |
| keep.09 | Mail on follow and on a comment by someone else, a webhook on a new article, all inside the request after the write; a deleted comment keeps its row with `deleted_at` (the proof folder's fixture patch) | Mail and webhook sinks, the comments table. |
| keep.10 | `DjangoJSONEncoder` times: ISO 8601, microseconds cut to milliseconds, `Z`; no fraction at all when the microsecond is 0 | The judge keeps a timestamp's shape. |
