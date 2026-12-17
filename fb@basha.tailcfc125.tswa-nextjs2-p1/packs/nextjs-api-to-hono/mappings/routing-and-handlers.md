---
when: phase=port|fix, mode=api, area=global|routing|handlers
level: should
check: review
evidence: examples/api-nextjs-api-to-hono/port/src/routes
---
# Routing and handlers

Route handlers (`app/api/**/route.ts`) and Pages Router API routes (`pages/api/**`) to Hono apps.
Measured on Next.js 14.0.3 and Hono 4.6 with `@hono/node-server` against the sample app. "Proven" means a request
in the sample corpus or a generated probe covers it and the final run shows no finding.

| id | Next.js | Hono | Why | Evidence |
|---|---|---|---|---|
| routing.01 | `app/api/articles/[slug]/route.ts` exporting `PUT` and `DELETE` | `articles.put('/api/articles/:slug', ...)`, `articles.delete(...)`, `c.req.param('slug')` | `[slug]` is `:slug`; the exported function name is the method. | proven |
| routing.02 | `[...nextauth]` catch-all | Explicit routes for the paths you use | Port only what clients call and say what you left out. | proven for five routes |
| routing.03 | `await req.json()` | `await c.req.json()` | Both ignore the request content type and throw on bad JSON. No body parser to configure (unlike Express). | proven (probes `body-bad-json`, `body-wrong-content-type`) |
| routing.04 | Throw inside a handler: empty-body 500 | `app.onError(() => new Response(null, { status: 500, headers: NO_CT }))` | Hono catches async errors itself. | proven |
| routing.05 | `NextResponse.json(x, { status })` | `c.json(x, status)` | Closest match: both build a Web `Response`. | proven |
| routing.06 | Method not exported (405 with empty body, no content type), `OPTIONS` also 405 | After mounting the routers, `app.all(path, () => new Response(null, { status: 405 }))` for every path in `app.routes` | Hono answers 404 for an unknown method on a known path. | proven (probe `method-unsupported`, access matrix) |
| routing.07 | Empty response with no `Content-Type` (405, 500, redirects) | Mark the response and strip the header in `server.ts` | `@hono/node-server` adds `text/plain; charset=UTF-8` to any response without one. This was the only cause of the 24 findings of the first run. Not an issue on Cloudflare Workers or other runtimes. | proven |
| routing.08 | `NextResponse.redirect(url)` | `c.redirect(url, 302)` plus the marker above | Same default content type problem on Node. | proven |
| routing.09 | Unknown path | `app.notFound(...)` 404 `text/html` | Status and content type are what clients see. | proven |
| routing.10 | `export const runtime = 'edge'` on a handler | Hono runs on Node, Workers, Deno, Bun. A handler that used edge-only APIs may move with it unchanged, but the sample's Prisma needs Node (or Accelerate / a driver adapter) | Pick the adapter by where the Prisma client can run. | upstream docs only |
| routing.11 | `pages/api/*.ts` with a `req.method` switch | One `app.on(method, path, ...)` per method | Copy the switch's default status and body. | not in the sample |
