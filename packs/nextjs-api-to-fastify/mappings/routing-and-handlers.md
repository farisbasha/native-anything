---
when: phase=port|fix, mode=api, area=global|routing|handlers
level: should
check: review
evidence: examples/api-nextjs-api-to-fastify/port/src/routes
---
# Routing and handlers

Route handlers (`app/api/**/route.ts`) and Pages Router API routes (`pages/api/**`) to Fastify.
Measured on Next.js 14.0.3 and Fastify 5 against the sample app. "Proven" means a request in the sample corpus or a
generated probe covers it and the final run shows no finding.

| id | Next.js | Fastify | Why | Evidence |
|---|---|---|---|---|
| routing.01 | `app/api/articles/[slug]/route.ts` exporting `PUT` and `DELETE` | One plugin per route folder (`export async function articles(app: FastifyInstance)`), `app.put<{ Params: { slug: string } }>('/api/articles/:slug', ...)`, `req.params.slug` | `[slug]` is `:slug`; the exported function name is the method. The generic types `req.params`. | proven |
| routing.02 | `[...nextauth]` catch-all | Explicit routes for the paths you use | Port only what clients call and say what you left out. | proven for five routes |
| routing.03 | `await req.json()` | `app.removeAllContentTypeParsers()` then `app.addContentTypeParser('*', { parseAs: 'string' }, ...)`, and `JSON.parse(req.body)` in the handler | Next.js ignores the request content type and throws on bad JSON. Fastify would answer 415 or 400 before your handler runs. | proven (probes `body-bad-json`, `body-wrong-content-type`) |
| routing.04 | Throw inside a handler: empty-body 500 | `app.setErrorHandler((err, _req, reply) => reply.code(500).send())` | Fastify catches async errors itself and would otherwise answer with a JSON error body. | proven |
| routing.05 | `NextResponse.json(x, { status })` | `reply.code(status).header('content-type', 'application/json').send(Buffer.from(JSON.stringify(x)))` | Next.js sends `Content-Type: application/json` with **no** charset. Fastify 5's `send()` appends `; charset=utf-8` to a JSON content type when the payload is a string (or an object it serialises); a Buffer is sent with the content type as set. Wrap it in one helper (`sendJson` in `lib/response.ts`) and use it for every JSON answer, the auth routes included. | Fastify 5 `lib/reply.js` (`send`); port test `test/auth-http.test.ts`; the response-header comparison of #502 found `charset=utf-8` on 48 requests of ledger run 50349939696 (this row said the opposite before) |
| routing.06 | Method not exported (405 with empty body, no content type), `OPTIONS` also 405 | In `app.setNotFoundHandler`: when the path matches a registered route (collected with an `onRoute` hook) answer `reply.code(405).send()` | Fastify sends a known path with an unknown method to the not-found handler, like an unknown path. | proven (probe `method-unsupported`, access matrix) |
| routing.07 | Empty response with no `Content-Type` (405, 500, redirects) | `reply.send()` with no payload | Fastify adds no content type to an empty reply, so no workaround is needed (the Hono adapter needs one). | proven |
| routing.08 | `NextResponse.redirect(url)` | `reply.code(302).header('location', url).send()` | Do not use `reply.redirect` if you want no body. | proven |
| routing.09 | Unknown path | `setNotFoundHandler` answering 404 `text/html` | Status and content type are what clients see. | proven |
| routing.10 | `export const runtime = 'edge'` on a handler | Fastify runs on Node only. Move the handler's edge-only APIs to Node ones; the sample's Prisma needs Node anyway | Pick the target by where the Prisma client can run. | upstream docs only |
| routing.11 | `pages/api/*.ts` with a `req.method` switch | One `app.<method>(path, ...)` per method | Copy the switch's default status and body. | not in the sample |
