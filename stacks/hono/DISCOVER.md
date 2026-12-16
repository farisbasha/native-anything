---
when: phase=discover
evidence: examples/api-express-to-hono/port
---
# Hono: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Hono service, from `rwa detect --json`.

## run.01 Take run from package.json, built output first
- level: must
- check: G2

Use `scripts.start`, else the Dockerfile `CMD`; record `build` when it compiles TypeScript. On Node,
`serve({ fetch: app.fetch, port: 8787 })` gives `ports: [8787]` (3000 when no port); Bun and Workers use `export default app`.
Do: `"run": {"command": "node dist/src/server.js", "evidence": {"file": "examples/api-nextjs-api-to-hono/port/package.json", "quote": "\"start\": \"node dist/src/server.js\""}}`.
Don't: use `"dev": "tsx watch src/index.ts"` (test/fixtures/detect/hono/package.json); it restarts on file changes.

## routes.01 List every route with its mount prefix
- level: must
- check: G1

Find `app.<verb>(`, `app.on(` and `app.all(` on every `new Hono()`. Follow `app.route('/x', sub)` to the parent and
join the prefixes; add `basePath('/x')` of each instance. Write paths as `{param}`: `/:slug` becomes `/{slug}`,
`/:id{[0-9]+}` becomes `/{id}`.
Do: quote `app.get("/api/articles/:slug", verifyToken, h(articles.singleArticle));` (examples/api-express-to-hono/port/index.js) as `GET /api/articles/{slug}`.
Don't: drop the prefix of `for (const r of routers) app.route('/', r);` (examples/api-nextjs-api-to-hono/port/src/app.ts) when it is not `/`.

## routes.02 Give every path parameter a sample from the seed
- level: must
- check: G1

Use an id or slug the seed creates. A parameter without one fails `param-no-sample`.
Do: `{"name": "slug", "in": "path", "sample": "<a slug the seed inserts>"}`.
Don't: invent a value the seed never creates.

## auth.01 Find the middleware that reads the credential
- level: must
- check: G1

Search `c.req.header(`, `getCookie(`, `hono/jwt`, `bearerAuth`, `basicAuth`. Middleware covers the routes its
`app.use('<path>', mw)` pattern matches, registered before them, or the routes it is passed to.
Do: quote `const header = c.req.header("authorization");` (examples/api-express-to-hono/port/middleware/authentication.js) and set `kind: "jwt-bearer"`.
Don't: mark a route `auth: true` unless the middleware is in its chain.

## seed.01 Find the reset and the seed the project already uses
- level: must
- check: G2

Look in scripts (`db:reset`, `migrate`, `seed`), drizzle-kit, prisma, wrangler `d1 migrations` and compose files.
None: a blocking unknown.
Do: `{"question": "No reset script: may we recreate the database from the migrations?", "blocks": "scaffold"}`.
Don't: invent `npm run db:reset`.

## traps.01 Record the defaults clients depend on
- level: should
- check: review

Note `strict`, `app.notFound`, `app.onError`, body limits and which routes read the body (LEAVING.md uses them).

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
