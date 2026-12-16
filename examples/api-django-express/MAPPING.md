# Mapping: Django Ninja to Express

Where each part of [c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja) (commit
`33b88f1`, plus `django-patches/0001-side-effects.patch`) went in `express/`, and every decision. OLD is the
reference: where it does something odd, the port does the same, and the decision says so.

## Files

| Django | Express | Notes |
|---|---|---|
| `config/urls.py` (`NinjaAPI`, handlers, routers) | `src/app.ts`, `src/errors.ts` | One `app.all` per path, method lookup, the four exception handlers as `Reply` objects |
| `config/settings.py` | `src/config.ts` | Environment only |
| `apps/accounts/api.py` | `src/routes/users.ts` | Register, login, current user, profile update, profiles, follow |
| `apps/accounts/schemas.py` | `src/validation.ts`, `src/email.ts`, `src/resources.ts` | pydantic checks and the output shapes |
| `apps/accounts/models.py`, migrations | `migrations/20260101000000_create_tables.ts` | Same table and column names |
| `apps/articles/api.py`, `schemas.py`, `models.py` | `src/routes/articles.ts`, `src/slug.ts`, `src/resources.ts` | Feed, list, CRUD, favorites, tags |
| `apps/comments/*` | `src/routes/comments.ts` | List, create, delete (soft) |
| `helpers/jwt_utils.py` and `jwt_ninja` | `src/auth.ts`, `src/jwt.ts`, `src/password.ts` | `TokenAuth`, token and session, PBKDF2 |
| `helpers/exceptions.py` | `src/errors.ts`, `integrityField` in `src/routes/users.ts` | `ResourceNotFound`, `clean_integrity_error` |
| `helpers/effects.py` (fixture patch) | `src/events.ts` | Mail and webhook |
| `config/settings.py` `EMAIL_*`, `WEBHOOK_URL` (fixture patch) | `src/config.ts` | `MAIL_*`, `WEBHOOK_URL` |
| Django admin, `/docs`, `/openapi.json`, `/auth/*` (jwt-ninja router), CORS middleware | not ported | See D13 |

## Decisions

- **D1. Django's physical schema.** The port creates the same tables and columns (`accounts_user`,
  `articles_article`, `comments_comment`, `jwt_ninja_session` ...) and skips a table that exists, so it can start on
  a database Django migrated. Both databases are compared with the same SQL. Differences: `bigserial` ids instead of
  identity columns, foreign keys not deferrable, Django's own tables (`django_*`, `auth_*`) not created.
- **D2. `accounts_user_followers` direction.** `from_user_id` is the followed user, `to_user_id` the follower. The
  M2M field is declared on the followed side (`profile.followers.add(request.user)`).
- **D3. Password hashes.** `pbkdf2_sha256$1000000$<salt>$<hash>`, the Django 5.2 default, written and read by the
  port. A unit test checks a hash made by Django. The database diff compares algorithm and iteration count, not the
  salted hash.
- **D4. Tokens and sessions.** The token is the PyJWT HS256 token jwt-ninja issues, signed with Django's
  `SECRET_KEY`, byte for byte (a test compares against PyJWT output). Every token creation also writes a
  `jwt_ninja_session` row, as `create_jwt_token` does, and a request is authenticated only while that row exists.
  The `jwt_ninja_session` row count is a named check in the report. Expiry is the 7 days the project's `JWT_NINJA`
  dict asks for, set through `JWT_ACCESS_TOKEN_EXPIRE_SECONDS` in both services (see D12).
- **D5. Copied quirks, on purpose.** Each of these was observed on OLD, and each is a request in the corpus or the
  probes:
  - unknown URL: Django's HTML 404 page; wrong method (`PATCH`, `OPTIONS`, `HEAD`): 405, `text/html`, body
    `Method not allowed`; an unhandled exception: Django's HTML 500 page;
  - a token that does not decode, whose session is gone or expired, or whose user is gone: `APIError` is not handled
    by any handler, so a required-auth route answers the HTML 500. The same token on a `pass_even` route is
    anonymous (200);
  - `Authorization: token x`, `Basic x` and `?token=` are 401; `Bearer x` works;
  - `GET /api/articles` has no `auth=` and never reads the token: `favorited` and `following` are always false;
  - favouriting twice, `PUT /api/user` with a taken email or username, `PUT /api/articles/x` with `title`,
    `description` or `body` set to `null`, a `limit` or `offset` below zero, a title over 150 characters and a tag
    over 100 characters are all HTML 500;
  - following twice and unfollowing when not following are `409` with the JSON body `null`;
  - `DELETE /articles/x/comments/<id>` looks the comment up by id only, not by article;
  - `PUT /api/articles/x` recomputes the slug in memory on every save but stores it only when the title is updated,
    so the response can carry a slug that is not in the database;
  - `tagList: [""]` creates an empty tag; `!!!` as a title makes the slug `""`.
  A fix for any of these is a change to OLD first. Make it after the report is green.
- **D6. Dates.** `toISOString()`: UTC, milliseconds, `Z`. Measured on OLD responses.
- **D7. Slugs.** `slugify` is a port of `django.utils.text.slugify` (checked by a test against Django output). A taken
  slug gets `-` and 8 random hex characters. Random values cannot match across runs; the report masks slugs captured
  from each side's own responses.
- **D8. Tags are created before, and outside, the article transaction.** A failed article insert leaves its new tags
  behind, as in OLD.
- **D9. Retention.** `Comment.delete()` is soft (fixture patch): the row stays with `deleted_at` set and normal reads
  skip it. Deleting an article removes every comment of it for good, soft-deleted ones included, because Django's
  delete collector runs plain `DELETE`. The port does the same in one transaction.
- **D10. Validation.** `src/validation.ts` ports the pydantic v2 messages and the Ninja error envelope for the types
  this API uses. `src/email.ts` ports the part of email-validator 2.1.1 the API depends on. Not ported: IDNA domains,
  quoted local parts, every pydantic type the API does not use.
- **D11. Side effects.** Mail and webhook are sent inside the request after the database write, and a failure is a
  500 (fixture patch, same as OLD). Mail text matches byte for byte, including the comment mail without a final
  newline. The follow mail is sent only when a follow row was added. A non-2xx webhook answer is an error, as
  `urlopen` raises on it.
- **D12. Rig.** Django runs under `runserver --noreload` (single image, same as the project's Dockerfile `CMD`) with
  `psycopg2-binary` instead of `psycopg2` (same module, no compiler in the image) and `jwtninja` pinned to 1.1.0
  (the project does not pin it). jwtninja 1.1.0 does not read the `JWT_NINJA` dict of `settings.py`, so its tokens
  last 5 minutes by default; the rig sets `JWT_ACCESS_TOKEN_EXPIRE_SECONDS=604800` on both sides so that a long run
  does not outlive its tokens. A reset after the first one truncates the application tables and restarts the
  identity counters instead of recreating the container: neither service keeps state outside the database.
- **D13. Not ported and not measured.** Django admin, `/docs` and `/openapi.json` (Swagger), the jwt-ninja `/auth/*`
  router (login, refresh, sessions), CORS headers (`CorsMiddleware`, only visible with an `Origin` header), the
  `createUser` management command, password validators (the sample never calls them), concurrency, rate limits
  (none in OLD).
- **D14. The `Allow` header.** OLD builds it from a Python set, so its order changes between processes. The config
  leaves `allow` out of `normalise.headers`; the port sends the methods sorted.
