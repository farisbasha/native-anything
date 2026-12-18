---
when: phase=port|fix, mode=api, area=global|headers
level: must
check: G16
evidence: examples/api-laravel-to-go/port/src/headers.go
---
# Response headers: HandleCors and Symfony's defaults in a Go front handler

`HandleCors` is global middleware and wraps every answer whose path matches `config/cors.php` `paths`, error answers
included. With `supports_credentials` true php-cors never sends `*`: it echoes an allowed `Origin` and adds
`Vary: Origin` to every answer of the path, with or without an `Origin`; any OPTIONS gets
`Vary: Access-Control-Request-Method`. Symfony's `ResponseHeaderBag` gives an answer without its own `Cache-Control`
the value `no-cache, private`, and `JsonResponse` sends `application/json` with no charset. Source: laravel/framework
9.17 `Illuminate/Http/Middleware/HandleCors.php`, fruitcake/php-cors 1.2.0 `src/CorsService.php` (the original's
`vendor/` at its pin), proven for the same original by the laravel-to-axum ledger run 50250777027.

| id | Laravel | Go | Why |
|---|---|---|---|
| headers.01 | `HandleCors` (global): every answer of `api/*`: `Vary: Origin`; with an `Origin`: that origin echoed and `Access-Control-Allow-Credentials: true`; any OPTIONS: `Vary: Access-Control-Request-Method`; a preflight: 204 with methods, headers and max age | one front `http.Handler` that adds them to every answer, also its own 404, 405 and OPTIONS answers | Middleware set on the routes only misses the answers the router gives itself. |
| headers.02 | Symfony `ResponseHeaderBag`: no `Cache-Control` from the app means `Cache-Control: no-cache, private` on every answer | the same front handler, only when the answer has none | net/http sends no `Cache-Control` at all. |
| headers.03 | `JsonResponse`: `Content-Type: application/json`, no charset | set it on every JSON answer before `WriteHeader`; never leave it unset | net/http sniffs a missing type (`text/plain; charset=utf-8`), and the proof compares the charset. |

Calibrated: Laravel 9.17.0, fruitcake/php-cors 1.2.0.
