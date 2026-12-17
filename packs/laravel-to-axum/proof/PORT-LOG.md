# Port log: laravel-to-axum

Written while porting. Runs marked "local" ran the patched original at its pin on PHP 8.1 (Herd) with its built-in
server, `APP_ENV=production`, `migrate:fresh`, against the port's release build, each with its own database in a
private PostgreSQL 17, with `rwa`'s SMTP and HTTP sinks; hosted runs are named by their id.

## What I read

- The original at its pin with both fixture patches: `routes/api.php`, `app/Http/Kernel.php`,
  `app/Http/Controllers/Api/**`, `app/Http/Requests/Api/*`, `app/Http/Resources/Api/*`, `app/Models/*`,
  `app/Policies/*`, `app/Auth/JwtGuard.php`, `app/Jwt/*`, `app/Exceptions/Handler.php`, `app/Listeners/*`,
  `app/Mail/*`, `resources/views/emails/*`, `lang/en/*.php`, `config/auth.php`, `config/jwt.php`, `config/hashing.php`.
- Laravel 9.17 in its vendor folder: `Validation/Validator.php`, `Concerns/ValidatesAttributes.php`,
  `Rules/Password.php`, `Foundation/Http/Middleware/TransformsRequest.php` and `TrimStrings.php`, `Http/Request.php`,
  `Routing/RouteCollection.php`.
- `examples/api-laravel-express/port` (the Express port proven 455 of 455 against the same original) and its
  `MAPPING.md`; the original's recorded answers in the ledger run 49856817020 (artifact
  `api-proof-laravel-to-express`, `exchanges/old.jsonl`).
- `packs/django-to-axum` (side effects) and `stacks/rust/ARRIVING.md`.

## Log

1. **The oracle before the code.** The original's 403 recorded answers have 31 distinct error answers (by status
   and the start of the body): 401 `Unauthenticated.`, 403, 404 `Resource not found.` and the empty route 404, four
   405 messages, the 422 validation messages, and the HTML 302 and 500 of the two waived requests without `Accept`. Rules `routing.03`, `routing.06`, `valid.09`.
2. **The original's SQL, from PostgreSQL.** `log_statement = all` on the local PostgreSQL logged every Eloquent
   statement for a register, create, follow, favorite, list with all three filters, feed, comment and update. The
   relations have no `ORDER BY`, `syncWithoutDetaching` reads the pivot before inserting, an empty `whereIn` is
   `0 = 1`. The port sends those statements. Rules `data.03`, `data.04`, `data.05`.
3. **PHP 8.3 cannot run the original.** On the machine's default PHP 8.3 every request was a 500 (`Carbon::setLastErrors():
   Argument #1 must be of type array, false given`); the rig's image uses PHP 8.1, and Herd's `php81` ran it. Not a
   rule: an environment fact, kept in `pre-port.03`.
4. **TrimStrings sees dotted keys.** `TransformsRequest::cleanArray` passes `user.password` to `TrimStrings`, whose
   except list holds `password`: a nested password is trimmed, a top-level one is not. The Express port kept every
   `password` key. Read in the vendor folder; not reached by the corpus. Rule `valid.02`.
5. **The validator's own rules.** Checked against the original: `{"username": 12345}` answers only "must be a string"
   (`unique` is skipped after a failure), `password: ["p"]` answers "must be a string" once and "at least 8
   characters" (the `MessageBag` drops `Password::min`'s duplicate; the size is the array count, the message the
   string one), `?limit=007` and `?limit=1e2` are not integers, `?tag=` is null and fails `string`. Rules `valid.03`
   to `valid.07`.
6. **OPTIONS and 405 list methods differently.** `OPTIONS /api/articles` answers 200 with `Allow: GET,HEAD,POST`;
   `PATCH /api/tags` answers 405 with `Allow: GET, HEAD` and the same list in the message, in `Router::$verbs` order;
   `PUT /api/articles/feed` reaches `{slug}`. Checked against the original. Rules `routing.02` to `routing.04`.
7. **The token is re-encoded to be checked.** `Validator::validate` signs `headers()->toJson()` and
   `claims()->toJson()`, not the segments it received, and `Generator::token` reads `iat` after `addSeconds`. Rules
   `auth.02` to `auth.04`.
8. **First local run: 455 of 455**, no noise run; the only findings were the two `fx-no-accept-header-*` requests
   under the inherited `json-only` waiver and the inherited `no-duplicate-titles` cascade.
9. **The scaffold kept another proof's names.** `rwa new proof laravel-to-axum --from api-laravel-express` renamed the
   port's container and host ports but kept `rwa2-pg`, `rwa2-laravel`, PostgreSQL port 15432 and the Express start
   function, which would collide with the Express proof on one host. Renamed by hand (`rwa-la-*`, 15281). Not a rule:
   tooling, reported in the pull request.

## Turned into rules

- `routing.03`, `routing.06`, `valid.09`: from entry 1
- `data.03`, `data.04`, `data.05`: from entry 2
- `valid.02`: from entry 4
- `valid.03`, `valid.04`, `valid.05`, `valid.06`, `valid.07`: from entry 5
- `routing.02`, `routing.03`, `routing.04`: from entry 6
- `auth.02`, `auth.03`, `auth.04`: from entry 7

## Not turned into rules

- Entry 3: an environment fact (kept as a checklist line).
- Entry 8: a result, not a rule.
- Entry 9: a scaffold detail, reported in the pull request.
