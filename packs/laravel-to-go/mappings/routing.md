---
when: phase=scaffold|port|fix, mode=api, area=global|routing|errors
level: must
check: G16
evidence: examples/api-laravel-to-go/port/src/main.go
---
# Laravel routing and the exception handler on net/http

Laravel answers some requests before a controller runs and renders every exception itself. Rebuild both in one
`http.Handler` in front of `http.ServeMux`. Source: laravel/framework 9.17 `Routing/RouteCollection.php`,
`Routing/Router.php` (`$verbs`), `Foundation/Exceptions/Handler.php`, and the original's `app/Exceptions/Handler.php`.

| id | Laravel | Go | Why |
|---|---|---|---|
| routing.01 | the matcher compares `rtrim($path, '/')`: any number of trailing slashes match | trim the path in the front handler and set `r.URL.Path` (and clear `RawPath`) before `ServeMux` sees it | `ServeMux` answers an unclean path with a 301 redirect of its own. |
| routing.02 | `OPTIONS` on a known URI: 200, empty, `text/html; charset=UTF-8`, `Allow: GET,HEAD,POST` (no spaces); a CORS preflight is `HandleCors`' 204 first | answer both in the front handler from a route table | `RouteCollection::getRouteForMethods`. |
| routing.03 | a wrong method: 405 `The PUT method is not supported for this route. Supported methods: DELETE.` with `Allow: DELETE`, in `Router::$verbs` order without the request's own method | compute it from the same route table; never let `ServeMux` answer a 405 | `ServeMux` writes `Method Not Allowed` as text with its own `Allow`. |
| routing.04 | `articles/feed` (GET) is registered before `articles/{slug}`; PUT and DELETE on `feed` match `{slug}` | Go 1.22 patterns do the same: `GET /api/articles/feed` is more specific, `PUT /api/articles/{slug}` takes `feed` | Check it: a router with static-first matching per method may 405 instead. |
| routing.05 | the handler's own JSON (`prepareJsonResponse`) is pretty-printed with 4 spaces and unescaped slashes: 404 `{"message": ""}`, 403, 405, 500 `Server Error`; `response()->json()` (401, 404 `Resource not found.`, 422, resources) is compact with `\/` | two encoders, `phpEncodePretty` and `phpEncode` | Clients that read raw bytes see the same text. |
| routing.06 | `auth:api` runs before the form request; the form request before `firstOrFail`; then `authorize` | the same order in every handler | An anonymous invalid body is 401; an invalid body on a missing article is 422. |
| routing.07 | `ModelNotFoundException` is 404 `Resource not found.`; `AuthorizationException` is 403 `This action is unauthorized.`; anything thrown is 500 | return a `*reply` from every failure; `recover` in the dispatcher turns a panic into the 500 | net/http's own panic answer is an empty 500 and a closed connection. |

Calibrated: Laravel 9.17, Go 1.26 `net/http`.
