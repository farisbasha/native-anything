# Port log: laravel-to-go

Runs marked "local" ran the patched original at its pin on PHP 8.1 (Herd) with its built-in server, `APP_ENV=production`,
`migrate:fresh` on every reset, against the port's binary (`go build`, Go 1.26), each with its own database in a private
PostgreSQL 17 on this Mac, with `rwa`'s SMTP and HTTP sinks; hosted runs are named by their id.

Written while porting. Each time the original surprised me, the pack was silent or wrong, or a proof run found a
difference, one entry. Entries that will happen again become rules (card `harness/contrib/pack/3-port.md`).

## What I read

- The original at its pin with both fixture patches: `routes/api.php`, `app/Http/Kernel.php`,
  `app/Http/Controllers/Api/**`, `app/Http/Requests/Api/*`, `app/Http/Resources/Api/*`, `app/Models/*`,
  `app/Policies/*`, `app/Auth/JwtGuard.php`, `app/Jwt/*`, `app/Exceptions/Handler.php`, `app/Listeners/*`,
  `app/Mail/*`, `resources/views/emails/*`, `lang/en/*.php`, `config/cors.php`, `config/jwt.php`.
- Laravel 9.17.0 in the original's `vendor/` (`composer install` on PHP 8.1): `Validation/Validator.php`,
  `Validation/Concerns/ValidatesAttributes.php` (the `validateUrl` pattern was copied from here),
  `Validation/ValidationException.php`, `Foundation/Http/Middleware/TrimStrings.php` and `TransformsRequest.php`,
  `Foundation/Exceptions/Handler.php`, `Http/Middleware/HandleCors.php`, fruitcake/php-cors 1.2.0 `CorsService.php`.
- `examples/api-laravel-to-axum/port/src/*` (the Axum port of the same original, 455 of 455 on the ledger): the map
  for the order of each handler and for the SQL statements; every decision was then checked in the original's source
  or its vendor folder above, and the SQL against the original's own statement log (entry 11).
- `packs/laravel-to-axum` and `packs/laravel-to-express` (the same original, proven), `packs/express-to-go` and
  `packs/spring-to-go` (Go targets), `stacks/go/ARRIVING.md`, `docs/api-proofs.md`, `docs/api-mode.md`.

## Log

1. **Go maps lose PHP's order.** The original answers keys in `toArray()` order and lists validation messages in rule
   order; `json_decode` keeps the order a client sent. A `map[string]any` input and `map[string][]string` errors would
   reorder both. Wrote an ordered value type (`*Obj`) decoded with `json.Decoder.Token` and one encoder for it
   (`port/src/phpjson.go`, `TestKeyOrderKept`). Rules `json.01`, `json.03`, `valid.08`.
2. **`json_encode` is not `encoding/json`.** PHP writes `\/` and `\uXXXX` and leaves `<>&` alone; an empty PHP array
   is `[]` even where a map is meant; the exception handler's own JSON is pretty-printed with four spaces and
   unescaped slashes. `TestPHPEncode` first failed on `{}` for an empty array. Rules `json.04`, `json.06`, `routing.05`.
3. **Numbers keep their PHP type.** `filter_var(FILTER_VALIDATE_INT)` accepts `5.0` and `true`, rejects `007`;
   `(int) "12abc"` is 12. Kept the text of every number (`json.Number`) and wrote `filterInt` and `intPrefix`
   (`TestInts`). Rules `json.02`, `valid.10`.
4. **RE2 has no `x` flag.** Laravel's `validateUrl` pattern is compiled with `~ixu`; Go's `regexp` rejects it as written.
   Copied the pattern from the vendor folder into `port/src/url.regex` (byte-identical to the Axum port's copy) and
   removed whitespace and `#` comments outside classes at start (`flattenExtended`, `TestURLPattern`). Rule `valid.07`.
5. **A literal U+FEFF in Go source.** `go vet` refused `input.go` ("illegal byte order mark") where `TrimStrings`'
   character set was written as the character itself; written as `\ufeff`. Not a rule: a one-off typing slip.
6. **x/crypto writes `$2a$` and refuses 73 bytes.** Laravel stores `$2y$`; the proof compares the cost only, but a
   cut-over database needs the original's prefix, and `GenerateFromPassword` returns `ErrPasswordTooLong` above 72
   bytes where PHP truncates (`TestBcrypt2y`). Rules `auth.05`, `auth.06`.
7. **ServeMux answers before the handler.** Go 1.22 patterns redirect an unclean path (`/api/tags/`) with 301 and write
   their own 405. A front handler trims the path, answers OPTIONS, 404 and 405 from a route table in `Router::$verbs`
   order, and only then calls the mux; `PUT /api/articles/feed` reaches `{slug}` as in Laravel. Rules `routing.01` to
   `routing.04`.
8. **net/http sniffs a missing Content-Type.** The preflight 204 has no type in Symfony; `ResponseWriter` would add
   one. `write` deletes the header explicitly when the reply has none. Rule `headers.03`.
9. **First local run: 455 of 471**, noise floor 0 of 419 requests. The 16 findings were all side effects the port sent
   and the original did not: the original's PHP server started with `PHP_CLI_SERVER_WORKERS=4` before the run kept its
   workers when the reset killed the master's PID, so the original served the whole run without the sinks' addresses.
   Environment, not the port: the local script now runs one PHP process (the rig's Docker reset recreates the
   container, so it cannot happen there). Checklist `pre-port.04`.
10. **Second local run (fast loop, no probes, no noise run): 220 of 220**, mails and webhooks the same on both sides.

11. **The SQL, from the original's statement log in this lane.** With `log_statement = all` on the private
    PostgreSQL, a register, two articles with tags and `GET /api/tags` on the original logged `select * from "tags"`
    for `Tag::all()` and `select "tags".*, "article_tag"."article_id" as "pivot_article_id", ...` for an article's
    tags. The first port had narrowed both to `select "name" ...`, which PostgreSQL may answer from the
    `tags_name_unique` index alone, in name order. Changed both to Eloquent's select lists (`tagNames`); the tag order
    was then the same as the original's for `["zz","aa","mm"]` then `["mm","bb"]`. The single-row lookups
    (`... where "name" = $1 limit 1`) keep a narrower column list: one row by a unique key has no order. Rule `data.03`.
12. **A token whose header is a JSON scalar is a 500 in the original.** `Token::__construct(array $headers)` gets a
    string, a `TypeError` the guard does not catch. Measured on the local original: `Authorization: Token
    base64("abc").base64(claims).x` on `GET /api/tags` and a claims scalar on `GET /api/user` both answer 500
    `Server Error`; the port the same (`errTypeError` in `jwt.go`). Rule `auth.03`.

## Turned into rules

- `json.01`, `json.03`, `valid.08`: from entry 1
- `json.04`, `json.06`, `routing.05`: from entry 2
- `json.02`, `valid.10`: from entry 3
- `valid.07`: from entry 4
- `auth.05`, `auth.06`: from entry 6
- `routing.01`, `routing.02`, `routing.03`, `routing.04`: from entry 7
- `headers.03`: from entry 8
- `pre-port.04`: from entry 9
- `data.03`: from entry 11
- `auth.03`: from entry 12

## Not turned into rules

- Entry 5: a typing slip, caught by `go vet`.
- Entry 10: a result, not a rule.
