# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, a port log entry, a file of the port or an upstream page.
The mapping files come with the port, from its port log.

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | trailing slashes, OPTIONS, 405, the feed and slug overlap, the exception handler's JSON on `net/http` | [main.go](../../../examples/api-laravel-to-go/port/src/main.go), [errors.go](../../../examples/api-laravel-to-go/port/src/errors.go), [PORT-LOG](../proof/PORT-LOG.md) |
| [json.md](json.md) | PHP arrays and `json_encode` in Go: key order, numbers, empty arrays, escaping | [phpjson.go](../../../examples/api-laravel-to-go/port/src/phpjson.go), [unit tests](../../../examples/api-laravel-to-go/port/src/php_test.go), [PORT-LOG](../proof/PORT-LOG.md) |
| [validation.md](validation.md) | input, TrimStrings, the validator's rules, messages and order | [validate.go](../../../examples/api-laravel-to-go/port/src/validate.go), [input.go](../../../examples/api-laravel-to-go/port/src/input.go), [PORT-LOG](../proof/PORT-LOG.md) |
| [auth.md](auth.md) | the JWT guard, the token format, bcrypt `$2y$` and 72 bytes, login | [jwt.go](../../../examples/api-laravel-to-go/port/src/jwt.go), [handlers.go](../../../examples/api-laravel-to-go/port/src/handlers.go), [x/crypto bcrypt](https://pkg.go.dev/golang.org/x/crypto/bcrypt) |
| [data.md](data.md) | tables, followers direction, unordered relations, pivots, timestamps, dirty updates, soft deletes | [db.go](../../../examples/api-laravel-to-go/port/src/db.go), [handlers.go](../../../examples/api-laravel-to-go/port/src/handlers.go) |
| [effects.md](effects.md) | listeners on the sync queue, mail text, webhooks | [effects.go](../../../examples/api-laravel-to-go/port/src/effects.go), [fixture patch](../../../examples/api-laravel-to-go/laravel-patches) |
| [headers.md](headers.md) | HandleCors (`Vary: Origin`, credentials, preflight), Symfony's default `Cache-Control`, the JSON media type | [headers.go](../../../examples/api-laravel-to-go/port/src/headers.go), [laravel-to-axum headers](../../laravel-to-axum/mappings/headers.md) (ledger run 50250777027), [php-cors 1.2.0 CorsService.php](https://github.com/fruitcake/php-cors/blob/v1.2.0/src/CorsService.php) |
