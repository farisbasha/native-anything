---
when: phase=plan|port|fix
evidence: packs/nextjs-api-to-hono/mappings/routing-and-handlers.md
---
# Next.js: leaving (the original is Next.js)

Behaviour Next.js gives for free that a port drops unless you keep it. Pack rules for the pair come after these.
Measured on Next.js 14.0.3 in examples/api-nextjs-api-to-hono; check the original's version.

## keep.01 Keep the 405 for a method the route file does not export
- level: must
- check: G16

A `route.ts` that does not export a method answers 405 with an empty body and no content type; `OPTIONS` too.
Do: after mounting the routers, answer 405 for each known path, as examples/api-nextjs-api-to-hono/port/src/app.ts does.
Don't: let the target answer 404 for a known path.

## keep.02 Keep the empty 500 of a handler that throws
- level: must
- check: G16

An uncaught error in a route handler is a 500 with an empty body and no content type.
Do: map every uncaught error to an empty 500 in the port's error handler.
Don't: return the target's JSON or text error body.

## keep.03 Keep the HTML 404 for unknown paths
- level: should
- check: review

An unknown path answers 404 `text/html` (the not-found page). A path outside `/api` may be a page with 200: that is
frontend behaviour, not part of an API port (packs/nextjs-api-to-hono/mappings/runtime-and-env.md).

## keep.04 Keep body reading per router
- level: should
- check: review

In `route.ts`, `await req.json()` ignores the content type and throws on bad JSON (an empty 500). In `pages/api`,
the built-in parser fills `req.body` from JSON and urlencoded bodies up to 1 MB unless `config.api.bodyParser` changes it.

## keep.05 Keep the methods a pages/api handler answers
- level: should
- check: review

A `pages/api` handler that never reads `req.method` answers every method alike. Copy its `switch` default status and body.

## keep.06 Keep the trailing slash redirect
- level: should
- check: review

By default `/api/x/` answers a 308 redirect to `/api/x`. With `trailingSlash: true` it is the other way round.

## keep.07 Keep the session a client already holds
- level: should
- check: review

A NextAuth original sets `next-auth.session-token`; a port that reads the same cookie keeps users signed in. Read
packs/nextjs-api-to-hono/mappings/auth-sessions.md before choosing.
