# Mappings and their evidence

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | trailing slashes, OPTIONS, 405, the feed and slug overlap, the exception handler's JSON | [port](../../../examples/api-laravel-to-axum/port/src/main.rs), [errors](../../../examples/api-laravel-to-axum/port/src/errors.rs), [PORT-LOG](../proof/PORT-LOG.md) entry 6 |
| [validation.md](validation.md) | input, TrimStrings, the validator's rules, messages and order | [port](../../../examples/api-laravel-to-axum/port/src/validate.rs), [input](../../../examples/api-laravel-to-axum/port/src/input.rs), [PORT-LOG](../proof/PORT-LOG.md) entries 4 and 5 |
| [auth.md](auth.md) | the JWT guard, the token format, bcrypt, login | [port](../../../examples/api-laravel-to-axum/port/src/jwt.rs), [PORT-LOG](../proof/PORT-LOG.md) entry 7 |
| [data.md](data.md) | tables, followers direction, unordered relations, pivots, timestamps, dirty updates, soft deletes | [port](../../../examples/api-laravel-to-axum/port/src/db.rs), [PORT-LOG](../proof/PORT-LOG.md) entry 2 |
| [effects.md](effects.md) | listeners on the sync queue, mail text, webhooks | [port](../../../examples/api-laravel-to-axum/port/src/effects.rs), [fixture patch](../../../examples/api-laravel-to-axum/laravel-patches) |
| [headers.md](headers.md) | HandleCors (`Vary: Origin`, credentials, preflight), Symfony's default `Cache-Control` | [port](../../../examples/api-laravel-to-axum/port/src/cors.rs), hosted re-judge run 50185308964 (#502) |
