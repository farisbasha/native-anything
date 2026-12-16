# Mapping: Django Ninja to FastAPI

Where each part of [c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja) (commit
`33b88f1`, plus `django-patches/0001-side-effects.patch`) went in `port/`, and every decision. OLD is the
reference: where it does something odd, the port does the same, and the decision says so. The behaviours are the same
ones the [Express port](../api-django-express/MAPPING.md) copies, so the two ports can be read side by side.

## Files

| Django | FastAPI | Notes |
|---|---|---|
| `config/urls.py` (`NinjaAPI`, handlers, routers) | `app/main.py`, `app/errors.py` | One `Reply` exception for the four Ninja handlers, handlers for 404, 405, validation and unhandled errors |
| `config/settings.py` | `app/config.py` | Environment only |
| `apps/accounts/api.py` | `app/routes/users.py` | Register, login, current user, profile update, profiles, follow |
| `apps/accounts/schemas.py`, `apps/articles/schemas.py`, `apps/comments/schemas.py` | `app/schemas.py`, `app/ninja_compat.py`, `app/resources.py` | The pydantic input schemas as they are; output shapes as dict builders |
| `apps/*/models.py`, migrations | `app/db.py` (`SCHEMA`) | Same table and column names |
| `apps/articles/api.py`, `models.py` | `app/routes/articles.py`, `app/slug.py` | Feed, list, CRUD, favorites, tags, slugs |
| `apps/comments/*` | `app/routes/comments.py` | List, create, delete (soft) |
| `helpers/jwt_utils.py`, `jwt_ninja` | `app/security.py`, `app/deps.py` | `TokenAuth`, token and session, PBKDF2 |
| `helpers/exceptions.py` | `app/errors.py`, `unique_field` in `app/routes/users.py` | `ResourceNotFound`, `clean_integrity_error` |
| `helpers/effects.py` (fixture patch) | `app/effects.py` | Mail and webhook |
| Django admin, `/docs`, `/openapi.json`, `/auth/*`, CORS middleware | not ported | See D12 |

## Decisions

- **D1. Django's physical schema.** The same tables and columns, created when missing (`create table if not exists`),
  so the port can start on a database Django migrated. `bigserial` ids instead of identity columns, foreign keys not
  deferrable, Django's own tables not created.
- **D2. `accounts_user_followers` direction.** `from_user_id` is the followed user, `to_user_id` the follower.
- **D3. Password hashes.** `pbkdf2_sha256$1000000$<salt>$<hash>` through `hashlib.pbkdf2_hmac`. A unit test checks a
  hash made by Django. The database diff compares algorithm and iteration count, not the salted hash.
- **D4. Tokens and sessions.** PyJWT HS256 signed with Django's `SECRET_KEY` (`JWT_SECRET`), the payload as jwt-ninja
  writes it; a unit test compares against a token PyJWT made. Every token also writes a `jwt_ninja_session` row and
  a request is authenticated only while that row exists. Expiry is 7 days through `JWT_ACCESS_TOKEN_EXPIRE_SECONDS`
  on both sides (jwt-ninja 1.1.0 ignores the `JWT_NINJA` dict).
- **D5. Copied quirks, on purpose.** See `packs/django-to-fastapi/mappings/behaviour-to-keep.md`: HTML 404, 405 and 500
  pages, the 500 on a bad token, `Bearer`/`Token` only, `GET /api/articles` ignoring the token, a second favourite,
  `null` fields in a partial update and negative slices as 500, 409 with the body `null`, the comment lookup by id only,
  the slug a body-only `PUT` prints but does not store, an empty tag and an empty slug. A fix for any of these is a
  change to OLD first.
- **D6. Dates.** `isoformat(timespec="milliseconds")`, UTC, `Z` (what `DjangoJSONEncoder` prints).
- **D7. Slugs.** `slugify` is `django.utils.text.slugify` written out (tests compare Django output). A taken slug gets
  `-` and 8 random hex characters; the report masks values captured from each side's own responses.
- **D8. Tags** are created before, and outside, the article transaction.
- **D9. Retention.** `Comment.delete()` is soft (fixture patch); deleting an article removes every comment of it for
  good, in one transaction.
- **D10. Validation.** The pydantic schemas are the original's, so the messages come from pydantic itself. Two Ninja
  behaviours are written out in `app/ninja_compat.py`: `DjangoGetter` (a non-object is read by attribute, a callable
  attribute is called) and the body parsing (any content type, 422 on `data` for no body, 400 for bad JSON).
- **D11. Side effects.** Mail (`smtplib`) and webhook (`urllib`, 3 s timeout) run inside the request after the write; a
  failure is a 500. The follow mail is sent only when a follow row was added.
- **D12. Not ported and not measured.** Django admin, Swagger, the jwt-ninja `/auth/*` router, CORS headers, the
  `createUser` command, password validators, concurrency, rate limits (none in OLD).
- **D13. `def`, not `async def`.** Every handler is synchronous (psycopg 3 with a pool, PBKDF2 of 1,000,000 rounds):
  FastAPI runs them in its thread pool, so a hash does not stall the event loop.
- **D14. The `Allow` header.** OLD builds it from a Python set; the config leaves `allow` out of `normalise.headers`
  and the port sends the methods sorted.
- **D15. Versions.** `port/requirements.txt` pins FastAPI 0.168.1, Starlette 1.10.0, uvicorn 0.58.0, psycopg 3.3.10,
  pydantic 2.14.4 (the version of the original's image), PyJWT 2.15.1 and email-validator 2.1.1 (the originals').
