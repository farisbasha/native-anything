---
when: phase=port|fix, mode=api, area=global|routing|handlers
level: should
check: review
evidence: examples/api-nextjs-api-to-express/port/src/routes
---
# Routing and handlers

Route handlers (`app/api/**/route.ts`) and Pages Router API routes (`pages/api/**`) to Express routers.
Numbers and behaviours below were measured on Next.js 14.0.3 and Express 4.21 against the sample app.
"Proven" means a request in the sample corpus or a generated probe covers it and the final run shows no finding.

| id | Next.js | Express | Why | Evidence |
|---|---|---|---|---|
| routing.01 | `app/api/articles/[slug]/route.ts` | `router.put('/api/articles/:slug', ...)` | The folder name `[slug]` is `:slug`; the exported function name is the method. One file with `PUT` and `DELETE` is two Express routes. | proven |
| routing.02 | `[...nextauth]` catch-all | Explicit routes for the paths you use (`/api/auth/csrf`, `/session`, `/providers`, `/callback/credentials`, `/signout`) | A catch-all hands everything to a library. Port only what the clients call and say what you left out. | proven for the five routes |
| routing.03 | `await req.json()` | Read the body as text (`express.text({ type: () => true })`), `JSON.parse` inside the handler | `req.json()` ignores the request content type and throws on bad JSON. `express.json()` skips non-JSON content types and answers 400 on bad JSON, which is a different status. | proven (probes `body-bad-json`, `body-wrong-content-type`) |
| routing.04 | Throw inside a handler | Empty-body 500: wrap async handlers (`h(fn)` catches and calls `next(err)`), end with an error middleware that sends `res.status(500).end()` | Express 4 does not catch rejected promises (the request hangs). Next.js answers an empty 500. | proven (bad JSON and `throw new Error('User not login')` cases) |
| routing.05 | `NextResponse.json(x, { status })` | `res.status(n)`, `res.setHeader('Content-Type', 'application/json')`, `res.send(Buffer.from(JSON.stringify(x)))` | Next.js sends `Content-Type: application/json` with **no** charset. Express adds `; charset=utf-8` three ways: `res.type()` and `res.set()` look the charset up for JSON, and `res.send(string)` appends it; Node's own `setHeader` plus a Buffer body avoids all three. Wrap it in one helper (`sendJson` in `lib/response.ts`) and use it for every JSON answer, the auth routes included. | Express 4.21 `res.set`/`res.send`; port test `test/auth-http.test.ts`; the response-header comparison of #502 found `charset=utf-8` on 48 requests of ledger run 50349887391 |
| routing.06 | Method not exported from the file (for example `GET` on a PUT/DELETE route, `DELETE` on `/api/auth/csrf`) | 405 with empty body and no content type; mount a catch-all after the routers that checks whether any route matches the path | Express answers 404 for an unknown method. Next.js answers 405 with no body. `OPTIONS` is also 405 in Next.js, but Express answers it itself with 200 and an `Allow` header: handle it before the routers. | proven (probe `method-unsupported`, access matrix) |
| routing.07 | Unknown path under `/api` | 404 `text/html` | The status and content type are what clients see; the body is the Next.js not-found page, not worth copying. | proven |
| routing.08 | `NextResponse.redirect(url)` / `redirect()` | `res.status(302).set('Location', url).end()` | `res.redirect()` adds a text body and `Content-Type: text/plain`, which the original does not send. | proven (login and signout probes) |
| routing.09 | `req.nextUrl.searchParams`, `req.cookies` | `req.query`, parse `req.headers.cookie` | `req.query` values can be arrays; coerce like the original does. | proven for cookies, upstream docs for queries |
| routing.10 | `export const runtime = 'edge'` on a handler | No equivalent. Express runs on Node only. | Check the handler imports no edge-only API and that nothing relies on edge latency. Middleware runs on the edge by default; this has no API effect when the matcher excludes `/api`. | not in the sample, upstream docs only |
| routing.11 | Route handler `GET` without request-dependent code is cached at build time in Next.js 14 | Express handlers always run | Not a mapping problem in this direction, but a GET that looked static on Next.js now hits the database each time; add HTTP caching headers if that matters. | not in the sample, upstream docs only |
| routing.12 | `pages/api/*.ts` with `req.method` switch | One router, one handler per method | The switch's default branch usually answers 405; copy its status and body. | not in the sample, same mapping as above |
