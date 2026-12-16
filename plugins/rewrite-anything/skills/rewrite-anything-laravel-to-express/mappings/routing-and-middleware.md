---
when: phase=port|fix, mode=api, area=global|routing
level: should
check: review
evidence: examples/api-laravel-express/express/src/app.ts
---
# Routing and middleware

Laravel routes, route groups and the middleware stack become Express routers and handlers. Port the stack
in the order Laravel runs it, because the order decides which error a client sees first.

| id | Laravel | Express | Why |
|---|---|---|---|
| routing.01 | `routes/api.php`, `Route::get('articles/{slug}', ...)` | `router.get('/articles/:slug', ...)`, mounted under `/api` | The `/api` prefix comes from `RouteServiceProvider`. Read it, do not assume it. |
| routing.02 | Route order (`articles/feed` before `articles/{slug}`) | Register the literal route first | Express matches in registration order, like Laravel. |
| routing.03 | `Route::middleware('auth:api')->group(...)` | One `requireUser` handler placed before the route handler | A route without it still reads the user when a token is sent (`$request->user()` in a resource). Keep both paths. |
| routing.04 | `'throttle:api'` in the `api` group | A counter per user id or IP before everything else | Limit and key are in `RouteServiceProvider`. Make the limit an env variable so a replay can raise it. |
| routing.05 | Global `TrimStrings` + `ConvertEmptyStringsToNull` | One body-parsing middleware that trims every string (except `password` fields) and turns `""` into `null`, in body and query | Every rule that follows sees `null`, not `""`. Skipping this changes `required` and `nullable` results. |
| routing.06 | JSON body parsing | Parse JSON only when the content type says JSON; a body that does not parse is empty input | `$request->input()` never throws on bad JSON. Express's default parser answers 400. |
| routing.07 | `$request->input('user')` merged with the query string | Body wins over query, both cleaned | Rules can read query keys (`limit`, `offset`, `token`). |
| routing.08 | Unknown URL | 404 `{"message": ""}` | Laravel's production message for `NotFoundHttpException` is empty. |
| routing.09 | Known URL, wrong method | 405 + `Allow`, message `The X method is not supported for this route. Supported methods: GET, HEAD.` | List `HEAD` after `GET`. Build the list from the same table that registers the routes. |
| routing.10 | Case-sensitive paths | `app.set('case sensitive routing', true)` | Express is case-insensitive by default, Laravel is not. |

Evidence: [routes and middleware in the example port](../../../examples/api-laravel-express/express/src/app.ts),
[body cleaning](../../../examples/api-laravel-express/express/src/http/input.ts),
[route registry](../../../examples/api-laravel-express/express/src/routes/registry.ts).
