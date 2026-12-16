---
when: phase=port|fix, mode=api, area=global|routing|query|handlers|errors|auth
level: should
check: review
evidence: examples/api-express-to-hono/port
---
# Express to Hono: concepts

How the Express constructs of a typical service map to Hono 4 (on Node through `@hono/node-server`), with the
pitfall that matters for a port. All rows were exercised by the RealWorld port in `examples/api-express-to-hono/port`.

## Server and routing

| id | Express | Hono | Why |
|---|---|---|---|
| routing.01 | `app.listen(port)` | `serve({ fetch: app.fetch, port, hostname: "0.0.0.0" })` from `@hono/node-server` | Hono is a Fetch handler; the adapter binds it to node's HTTP server. The default host is not `0.0.0.0`, which a container needs. |
| routing.02 | `app.use(express.json())` | a middleware that reads `await c.req.text()` when the content type is `application/json`, parses it and stores it with `c.set("body", value)` | Hono has no body-parser stage. Express leaves `req.body` undefined for any other content type, so handlers fail differently if you parse everything. |
| routing.03 | `express.json()` strict mode, empty body | return `undefined` for an empty string; throw for a top-level primitive | `express.json()` rejects `123` and `"x"` but not an empty body. |
| routing.04 | default body limit 100 kb | check the byte length of the text and throw above 102400 | Hono core has no limit; `hono/body-limit` answers its own 413 body, which differs from the original's error mapping. |
| routing.05 | a trailing slash is ignored | `new Hono({ strict: false })` | Hono's default is strict (`/a/` does not match `/a`). |
| routing.06 | routes match case-insensitively | not reproduced by this port; Hono matches case-sensitively | See `behaviour-to-keep.md`. |
| routing.07 | `req.query` parsed by node `querystring` (Express 5 default "simple") | `querystring.parse` on the raw query, not `c.req.query()` | Repeated keys and `a[b]=1` parse differently. |
| routing.08 | `router.get('/feed')` before `router.get('/:slug')` | register in the same order | Hono's `RegExpRouter` also tries routes in registration order, so the static route must come first. |
| routing.09 | unmatched GET: JSON 404, other methods: Express's HTML page | `app.notFound((c) => ...)`: JSON for GET, `c.html("Cannot POST /x", 404)` for the rest | Express answers unmatched non-GET requests with its own HTML 404. |
| routing.10 | `cors()` | one middleware: answer every `OPTIONS` with 204 and set `Access-Control-Allow-Origin: *` on every response | `hono/cors` answers only real preflight requests. |

## Handlers, middleware and errors

| id | Express | Hono | Why |
|---|---|---|---|
| handlers.01 | `(req, res, next)`, `try { ... } catch (e) { next(e) }` | `async (c) => ...`, let the error propagate | `app.onError` receives every thrown error, including the ones from middleware. |
| handlers.02 | `res.json(x)` | `return c.json(x)` | Serialised with `JSON.stringify`, so a model's `toJSON` still applies. |
| handlers.03 | `res.status(201).json(x)` | `c.status(201); return c.json(x)` | Set the status before `c.json`; a status passed to `c.json(x, 201)` works too. |
| handlers.04 | route-level middleware `verifyToken` | `async (c, next) => { ...; await next() }` passed before the handler | Throw once instead of calling `next(err)`; the original kept running after `next(err)` but only the first error was observable. |
| handlers.05 | `req.loggedUser = ...` | `c.set("loggedUser", ...)` and `c.get("loggedUser")` | Variables live on the context. A small `ctx(c)` view (`port/middleware/context.js`) keeps the controllers close to the original. |
| handlers.06 | `req.params.slug` | `c.req.param("slug")` | Same names. |
| handlers.07 | `req.headers.authorization` | `c.req.header("authorization")` | Header lookup is case-insensitive. |
| handlers.08 | error middleware `(err, req, res, next)` | `app.onError((err, c) => c.json({ errors: { body: [err.message] } }, status))` | Map every error to the same status and message. Hono's own `HTTPException` goes through the same handler. |
| handlers.09 | headers set after the handler | `await next(); c.res.headers.set(...)` | `c.header()` before `next()` is lost when a handler returns a new `Response`. Set the header after `next()`. |
| handlers.10 | listen after `sequelize.sync()` was fire-and-forget | `await sync()` then `serve(...)` | The port is ready only when the tables exist; the readiness probe depends on it. |

Evidence: [the proof report](../../../examples/api-express-to-hono/results/parity-report.v0.json), the port in
[examples/api-express-to-hono/port](../../../examples/api-express-to-hono/port). Versions: Express 5.2, Hono 4.x,
`@hono/node-server` 1.x, Node 22, Sequelize 6 (**calibrated**: the rows describe these versions).
