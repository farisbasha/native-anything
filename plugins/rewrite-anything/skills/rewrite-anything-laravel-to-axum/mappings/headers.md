---
when: phase=port|fix, mode=api, area=global|headers
level: must
check: G16
evidence: examples/api-laravel-to-axum/port/src/cors.rs
---
# Response headers: HandleCors and Symfony's defaults in the port

`HandleCors` is global middleware and wraps every answer whose path matches `config/cors.php` `paths`, error answers included. php-cors sends `*` only when every origin is allowed and `supports_credentials` is false; otherwise it echoes an allowed `Origin` and adds `Vary: Origin` to every answer of the path, with or without an `Origin`; any OPTIONS gets `Vary: Access-Control-Request-Method`. Symfony's `ResponseHeaderBag` gives an answer without its own `Cache-Control` the value `no-cache, private`, and `JsonResponse` sends no charset (source: fruitcake/php-cors 1.2.0 `CorsService.php`, laravel/framework 9.17 `HandleCors.php`, `ResponseHeaderBag::computeCacheControlValue`). This is how the port applies it.

| id | Laravel | Port | Why |
|---|---|---|---|
| headers.01 | `HandleCors` (global) with config/cors.php: paths `api/*`, `sanctum/csrf-cookie`; all origins and methods, `supports_credentials` true, allowed headers `Content-Type, X-Requested-With, Authorization`, `max_age` 864000. Every answer of such a path: `Vary: Origin`; with an `Origin`: that origin echoed and `Access-Control-Allow-Credentials: true`; any OPTIONS: `Vary: Access-Control-Request-Method`; a preflight: 204 with methods, headers and max age | `cors::actual`, `cors::preflight` and `cors::symfony_cache_control`, called from the front layer for every answer (also the router's 404/405 and the OPTIONS answers) | The hosted re-judge of #502 (run 50185308964) showed `vary: Origin` missing on 401 answers. The corpus sends no `Origin` and no preflight, so those cases are ported from php-cors 1.2.0, not proven. |
| headers.02 | Symfony `ResponseHeaderBag`: no `Cache-Control` set by the app means `Cache-Control: no-cache, private`, on every answer (also `/rwa-unknown-route`, outside `api/*`) | the same layer, only when the answer has none | `cache-control` was missing on 402 answers. |

Calibrated: Laravel 9.17.0, fruitcake/php-cors 1.2.0 (the original's composer.lock).
