# MAPPING: Laravel RealWorld to Express

Port of [f1amy/laravel-realworld-example-app](https://github.com/f1amy/laravel-realworld-example-app) (MIT,
commit `c14fb83`, plus [the fixture patch](../laravel-patches/README.md)) to Express 5, TypeScript and Knex.
Made with the `laravel-to-express` pack. One row per original file, then the decisions.

## File map

| Laravel | Express | Notes |
|---|---|---|
| `routes/api.php` | `src/routes/users.ts`, `src/routes/articles.ts`, `src/app.ts` | `route()` in `routes/registry.ts` records every route, so a known path with the wrong method answers 405 + `Allow` |
| `app/Http/Kernel.php` (global middleware) | `src/http/input.ts` | `TrimStrings` + `ConvertEmptyStringsToNull` run on body and query before any rule |
| `app/Http/Kernel.php` (`throttle:api`) | `src/http/throttle.ts` | 60 per minute per user id or IP; `API_RATE_LIMIT` as in the patched `RouteServiceProvider` |
| `app/Http/Middleware/Authenticate.php`, `app/Auth/JwtGuard.php` | `src/http/auth.ts` | `Authorization: Token <t>`, then `?token=`, then input `token` |
| `app/Jwt/*` | `src/jwt.ts` | same wire format, so Laravel tokens stay valid (see D2) |
| `app/Http/Requests/Api/*` | rules next to each route + `src/validation.ts` | a small port of Laravel's validator with its English messages |
| `app/Http/Resources/Api/*` | `src/resources.ts` | one function per resource; `when()` becomes an `if` |
| `app/Models/*` | `src/models.ts` (row types), queries inline in the routes | no model layer; scopes became query-builder calls |
| `app/Policies/*` | `if (a.author_id !== me.id) throw forbidden()` | policy checks run after the lookup, as `authorize()` did |
| `app/Exceptions/Handler.php` | error middleware in `src/app.ts`, `src/http/errors.ts` | |
| `app/Events`, `app/Listeners`, `app/Mail`, `resources/views/emails` | `src/events.ts` | awaited inside the request, like the `sync` queue |
| `database/migrations/*` | `migrations/20260101000000_create_tables.ts` | same tables and columns, see D4 |
| `config/*.php`, `.env` | `src/config.ts` | |
| `lang/en/*.php` | strings in `src/validation.ts`, `src/routes/*.ts` | |
| `tests/` | `test/port.test.ts` | unit tests for the pieces that are easy to get subtly wrong |

## Decisions

- **D1 Same schema.** The port creates the same tables and column names as the Laravel migrations, including
  the confusing `author_follower` (`author_id` is the user who follows, `follower_id` the user followed). An
  existing Laravel database can be adopted by pointing Express at it. Not ported: `personal_access_tokens`,
  `failed_jobs`, `password_resets` (unused by the API).
- **D2 Same token format.** Laravel signs `base64(header).base64(payload).base64(hex hmac)` with the raw
  `APP_KEY` string. The port issues and verifies exactly that, so tokens issued before the cutover keep working
  when `JWT_SECRET` is set to the same key. `test/port.test.ts` verifies a token produced by Laravel. The
  Laravel generator sets `iat` to the expiry time (it mutates `$now` before reading it); the port sets `iat`
  to now. No client or validator reads `iat`.
- **D3 JSON only.** Laravel decides by the `Accept` header. Without `Accept: application/json` it answers a
  302 on validation errors and an HTML 500 on a missing token (`Route [login] not defined`). The port always
  answers JSON. Waived in `laravel-vs-express.api.json` (`json-only`) for the two requests that omit `Accept`.
- **D4 Timestamps.** Columns are `timestamp(0)` without time zone, like Laravel's `timestamps()`, and the API prints
  `2026-12-16T10:00:00.000000Z` like Eloquent. A first version used `timestamptz` and printed `+00` before the
  fraction; the parity report showed it (every `createdAt` and `updatedAt` differed).
- **D5 No transactions.** The Laravel controllers write without a transaction (an article is stored, then its
  tags, then the webhook). The port keeps that order. A failing listener answers 500 after the row exists, in
  both.
- **D6 Soft deletes.** Only `comments` has `deleted_at` (added by the fixture patch). Deleting an article
  removes its comments for good through `ON DELETE CASCADE`.
- **D7 Ordering.** `latest()` orders by `created_at` only, a column with one-second resolution, so articles
  created in the same second come back in whatever order PostgreSQL picks. The first full run showed Laravel
  returning the newer one first on every tie while the port returned the older one (two pagination requests
  differed). The port adds `id desc` as a tie-break, which is also what the RealWorld spec asks for (most recent
  first). Laravel itself is not deterministic here; the noise run did not show it.
- **D8 Email and URL checks.** Laravel's `email` and `url` rules use libraries that are not ported. The port uses
  an RFC 5322 style pattern and `URL` parsing. Differences would show up as findings on the generated probes.
- **D9 Slugs.** `Str::slug` transliterates every script. The port strips Latin diacritics only; titles in other
  scripts produce a different slug (not covered by the corpus).
