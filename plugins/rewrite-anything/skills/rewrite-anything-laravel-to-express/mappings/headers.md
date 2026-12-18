---
when: phase=port|fix, mode=api, area=global|headers
level: must
check: G16
evidence: examples/api-laravel-express/port/src/http/frame.ts
---
# Response headers: HandleCors and Symfony's defaults in the port

`HandleCors` is global middleware and wraps every answer whose path matches `config/cors.php` `paths`, error answers included. php-cors sends `*` only when every origin is allowed and `supports_credentials` is false; otherwise it echoes an allowed `Origin` and adds `Vary: Origin` to every answer of the path, with or without an `Origin`; any OPTIONS gets `Vary: Access-Control-Request-Method`. Symfony's `ResponseHeaderBag` gives an answer without its own `Cache-Control` the value `no-cache, private`, and `JsonResponse` sends no charset (source: fruitcake/php-cors 1.2.0 `CorsService.php`, laravel/framework 9.17 `HandleCors.php`, `ResponseHeaderBag::computeCacheControlValue`). This is how the port applies it.

| id | Laravel | Port | Why |
|---|---|---|---|
| headers.01 | `HandleCors` (global) with config/cors.php: paths `api/*`, `sanctum/csrf-cookie`; all origins and methods, `supports_credentials` true, allowed headers `Content-Type, X-Requested-With, Authorization`, `max_age` 864000. Every answer of such a path: `Vary: Origin`; with an `Origin`: that origin echoed and `Access-Control-Allow-Credentials: true`; any OPTIONS: `Vary: Access-Control-Request-Method`; a preflight: 204 with methods, headers and max age | `laravelFrame`, the first middleware: `Cache-Control` and the CORS headers are set before the route runs, so every later answer (404, 405, 422, 500) carries them; a preflight is answered there | The hosted re-judge of #502 (run 50185308964) showed `vary: Origin` missing on 401 answers. The corpus sends no `Origin` and no preflight, so those cases are ported from php-cors 1.2.0, not proven. |
| headers.02 | Symfony `ResponseHeaderBag`: no `Cache-Control` set by the app means `Cache-Control: no-cache, private`, on every answer (also `/rwa-unknown-route`, outside `api/*`) | the same layer, only when the answer has none | `cache-control` was missing on 402 answers. |
| headers.03 | `JsonResponse`: `Content-Type: application/json`, no charset | a middleware gives each response a `res.json` that sets the header with `res.setHeader` and sends a `Buffer`: `res.set`/`res.type` add the charset for `application/json`, and `res.send` adds `charset=utf-8` to any string body | `content-type` parameters differed on 400 answers of the re-judge (`charset=utf-8` on the port only). |

Calibrated: Laravel 9.17.0, fruitcake/php-cors 1.2.0 (the original's composer.lock).
