---
when: phase=scaffold|port|fix, mode=api, area=global|routing|errors
level: must
check: G16
evidence: examples/api-laravel-to-axum/port/src/main.rs
---
# Laravel routing and the exception handler in Axum

Laravel answers some requests before a controller runs and renders every exception itself. Rebuild both in one
layer in front of the Axum router. General Axum traps (the `Allow` after a 405, extractor order) are `stacks/rust`
`setup.03`.

| id | Laravel | Axum | Why |
|---|---|---|---|
| routing.01 | the route matcher compares `rtrim($path, '/')`: any number of trailing slashes match | strip every trailing slash in a layer before the router | Axum matches bytes; `/api/tags//` is a list in the original. |
| routing.02 | `OPTIONS` on a known URI: 200, empty, `text/html; charset=UTF-8`, `Allow: GET,HEAD,POST` (no spaces) | answer it in the front layer; a CORS preflight (`Origin` and `Access-Control-Request-Method`) is `HandleCors`' 204 first | `RouteCollection::getRouteForMethods`; checked against the original. |
| routing.03 | a wrong method: 405 `The PUT method is not supported for this route. Supported methods: DELETE.`, `Allow: DELETE` | list the methods in `Router::$verbs` order (GET, HEAD, POST, PUT, PATCH, DELETE), without the request's own | 4 recorded answers; `PUT /api/articles/feed` reaches `{slug}` instead (routing.04). |
| routing.04 | `articles/feed` (GET) is registered before `articles/{slug}`; PUT and DELETE on `feed` match `{slug}` | give the feed route PUT and DELETE handlers that call the `{slug}` views with `feed` | Axum would answer 405 for them. |
| routing.05 | the handler's own JSON (`prepareJsonResponse`) is pretty-printed with unescaped slashes: 404 `{"message": ""}` for an unknown route, 403, 405, 500 `Server Error` | `json_encode_pretty`; `response()->json()` answers (401, 404 `Resource not found.`, 422, resources) stay compact with `\/` | Clients that read raw bytes see the same text. |
| routing.06 | `ModelNotFoundException` is 404 `Resource not found.` (`app/Exceptions/Handler.php`); `AuthorizationException` is 403 `This action is unauthorized.` | `not_found()`, `forbidden()` at the `firstOrFail` and `authorize` calls | 64 and 3 recorded answers. |
| routing.07 | `auth:api` runs before the form request; the form request before `firstOrFail`; then `authorize` | the same order in every handler | An anonymous invalid body is 401; an invalid body on a missing article is 422. |

Calibrated: Laravel 9.17, axum 0.8.9.
