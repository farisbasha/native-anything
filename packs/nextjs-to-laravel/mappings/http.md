---
when: phase=port|fix, mode=api
level: must
check: rwa prove api
evidence: examples/api-nextjs-to-laravel/port/app/Support/Untyped.php
---
# Responses: what Laravel adds that Next.js does not send

| id | Next.js | Laravel | Why |
|---|---|---|---|
| http.01 | `Response.json(null)` sends `null` | encode the body yourself (`JsonResponse::fromJsonString(json_encode($v))`) | `new JsonResponse(null)` sends `{}`. In the proof the header's `if (!user)` saw a truthy `{}` and the home page crashed |
| http.02 | an uncaught error is a 500 with an empty body and **no** `Content-Type` | mark such responses and remove the header after `prepare()` in the outermost middleware; set `ini_set('default_mimetype', '')` in `public/index.php` | PHP and Symfony's `Response::prepare()` both add `text/html; charset=UTF-8` to a response without a type |
| http.03 | `NextResponse.redirect()` in `middleware.ts`: 307, the URL as the body (see `http.05` for its form), no type. In a route handler: 307, empty body | a plain `Response` with `Location`, marked as untyped (`http.02`) | Symfony's `RedirectResponse` writes an HTML page with a type |
| http.04 | no CORS handling | remove `HandleCors` from the global middleware | it adds `Access-Control-Allow-Origin: *` on `/api` |
| http.05 | `NextResponse.redirect(new URL('/x', request.url))` in **middleware**: the URL is on the request's own origin and Next.js sends it **relative** (location and body `/x`). In a **route handler** the same expression names the server's own address (`http://localhost:3000/x`) and stays absolute | middleware: a relative `Location` and body; handlers: `APP_URL` (`http://localhost:<inner port>`) | the first two hosted runs showed both; on this Mac, with `next start -H 127.0.0.1`, middleware named `localhost` (another origin) and stayed absolute, which hid it |
| http.06 | a route handler's JSON (Drizzle rows) | camelCase keys in schema order, `timestamp` columns as `YYYY-MM-DDTHH:mm:ss.sssZ` (examples/api-nextjs-to-laravel/port/app/Support/Json.php) | Eloquent's `toArray()` gives snake_case and another date format |
| http.07 | `jwtVerify` throws on a malformed `session` cookie: `/api/user` answers an empty 500 | let the error through (`http.02`) instead of treating the visitor as signed out | a port that "fixes" it answers 200 `null` and the API proof reports it |
| http.08 | `Cache-Control`: a server action answers `no-cache, no-store, max-age=0, must-revalidate` (`app-render/action-handler.ts`); an action's redirect inside the application renders the page, so `private, no-cache, no-store, max-age=0, must-revalidate` (`lib/cache-control.ts`, `revalidate === 0`); a route handler and the middleware send **none** | `app/Support/CacheControl.php`: remove the header in the outermost middleware for `/api` and for responses marked by `Untyped` (`NextCacheControl`); set the dynamic value on the in-app redirect; send the action value from the response itself (`ActionJsonResponse`, `ActionResponse` override `sendHeaders`); route handlers and the CSRF abort of `SameOrigin` (which Next.js answers before the action handler) use `Action::plainJson`, which sends none | Symfony's `ResponseHeaderBag` adds `no-cache, private` when none is set and appends `, private` to any value without `public`, `private` or `s-maxage`, so the action value cannot go through the bag. Found by the response-header comparison of #502 (ledger run 50351089971: 42 `Cache-Control` findings; preview run 50417597550 left 6, the route handlers' JSON and the CSRF abort, fixed since); issue #638 |
