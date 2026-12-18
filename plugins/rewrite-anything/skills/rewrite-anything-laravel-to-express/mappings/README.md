# Mappings and their evidence

Every mapping in this pack points at evidence: a proof run, the sample port, or an upstream doc. The sample
is [f1amy/laravel-realworld-example-app](https://github.com/f1amy/laravel-realworld-example-app) (MIT) ported
to Express in [examples/api-laravel-express](../../../examples/api-laravel-express). The report that backs the
rows is [the board](../../../examples/api-laravel-express/results/laravel-vs-express/report.html).

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing-and-middleware.md](routing-and-middleware.md) | Route files, groups, global and group middleware, body cleaning, 404 and 405 | [app.ts](../../../examples/api-laravel-express/port/src/app.ts), [input.ts](../../../examples/api-laravel-express/port/src/http/input.ts), [Laravel Kernel docs](https://laravel.com/docs/11.x/middleware) |
| [eloquent-to-knex.md](eloquent-to-knex.md) | Models, relations, scopes, soft deletes, timestamps, pivots | [queries](../../../examples/api-laravel-express/port/src/routes/articles.ts), [DB diff in the report](../../../examples/api-laravel-express/results/laravel-vs-express/report.html), [Eloquent docs](https://laravel.com/docs/11.x/eloquent) |
| [validation.md](validation.md) | FormRequest rules, messages, order, the 422 body | [validator](../../../examples/api-laravel-express/port/src/validation.ts), [unit tests](../../../examples/api-laravel-express/port/test/port.test.ts), [Laravel validation docs](https://laravel.com/docs/11.x/validation) |
| [auth.md](auth.md) | Custom guard, token format, bcrypt, policies | [jwt.ts](../../../examples/api-laravel-express/port/src/jwt.ts), [token test with a token made by Laravel](../../../examples/api-laravel-express/port/test/port.test.ts), [access matrix in the report](../../../examples/api-laravel-express/results/laravel-vs-express/report.html) |
| [errors-and-resources.md](errors-and-resources.md) | Exception handler, API resources, wrapping, `when()` | [error middleware](../../../examples/api-laravel-express/port/src/app.ts), [resources.ts](../../../examples/api-laravel-express/port/src/resources.ts), [Laravel resources docs](https://laravel.com/docs/11.x/eloquent-resources) |
| [side-effects.md](side-effects.md) | Events, listeners, mail, queued webhook | [events.ts](../../../examples/api-laravel-express/port/src/events.ts), [the fixture patch](../../../examples/api-laravel-express/laravel-patches/README.md), [planted defects caught](../../../examples/api-laravel-express/results/planted-bugs/report.html) |
| [migrations.md](migrations.md) | Schema, reset, env, MySQL and PostgreSQL, the logical-table SQL | [migration](../../../examples/api-laravel-express/port/migrations/20260101000000_create_tables.ts), [config](../../../examples/api-laravel-express/laravel-vs-express.api.json), [Laravel migrations docs](https://laravel.com/docs/11.x/migrations) |
| [headers.md](headers.md) | HandleCors (`Vary: Origin`, credentials, preflight), Symfony's default `Cache-Control`, JSON without charset | [port](../../../examples/api-laravel-express/port/src/http/frame.ts), hosted re-judge run 50185308964 (#502) |
