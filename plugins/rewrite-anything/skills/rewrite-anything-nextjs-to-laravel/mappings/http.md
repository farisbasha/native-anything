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
| http.03 | `NextResponse.redirect()` in `middleware.ts`: 307, `location` absolute, the URL as the body, no type. In a route handler: 307, empty body | a plain `Response` with `Location`, marked as untyped (`http.02`) | Symfony's `RedirectResponse` writes an HTML page with a type |
| http.04 | no CORS handling | remove `HandleCors` from the global middleware | it adds `Access-Control-Allow-Origin: *` on `/api` |
| http.05 | redirect URLs built from the server's own address (`http://localhost:3000/...` behind a proxy) | `APP_URL` set to the same address, both sides on the same inner port | the `location` header is compared as text |
| http.06 | a route handler's JSON (Drizzle rows) | camelCase keys in schema order, `timestamp` columns as `YYYY-MM-DDTHH:mm:ss.sssZ` (examples/api-nextjs-to-laravel/port/app/Support/Json.php) | Eloquent's `toArray()` gives snake_case and another date format |
| http.07 | `jwtVerify` throws on a malformed `session` cookie: `/api/user` answers an empty 500 | let the error through (`http.02`) instead of treating the visitor as signed out | a port that "fixes" it answers 200 `null` and the API proof reports it |
