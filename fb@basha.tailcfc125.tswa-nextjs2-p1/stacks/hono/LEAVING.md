---
when: phase=plan|port|fix
evidence: packs/express-to-hono/mappings/concepts.md
---
# Hono: leaving (the original is Hono)

Behaviour Hono gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the 404 for unknown routes and wrong methods
- level: must
- check: G16

Without `app.notFound`, Hono answers `404 Not Found` as `text/plain`. A known path with another method gets the same
404, not a 405.
Do: answer the port's unknown routes and wrong methods with the original's status, body and content type.
Don't: keep the target's JSON 404 or its 405.

## keep.02 Keep the error answers of thrown errors
- level: must
- check: G16

Without `app.onError`, an `HTTPException` answers its own response and any other error a 500 `Internal Server Error`
as `text/plain`. Read `app.onError` when the original sets one, and port it line by line.
Do: give every 500 of the port the original's body and content type.
Don't: return the target framework's JSON error body.

## keep.03 Keep body reading as the handler does it
- level: must
- check: G16

Hono parses nothing before the handler. `c.req.json()` ignores the request content type and throws on bad JSON, which
then goes to the error handler. A validator middleware (`validator`, `zValidator`) answers 400 with its own body.
Do: read the body inside the port's handler the way the original does, with no global parser.
Don't: add a body parser that rejects a content type the original accepted.

## keep.04 Keep strict trailing slash and case
- level: should
- check: review

By default `/users/` does not match `/users` (404) unless `new Hono({ strict: false })`, and matching is
case-sensitive. A port to Express matches both.

## keep.05 Keep the content type of empty responses
- level: should
- check: review

On Node, `@hono/node-server` adds `text/plain; charset=UTF-8` to any response without a content type (a 204, an empty
error). An original on Node sends that header; one on Workers or Bun does not.

## keep.06 Keep route and middleware order
- level: should
- check: review

Routes and middleware run in registration order; the first matching handler answers. A middleware registered after a
route does not run before it. Keep the order when the port's router works another way.
