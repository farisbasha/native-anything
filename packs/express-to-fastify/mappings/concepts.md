# Express to Fastify: concepts

How the Express constructs of a typical service map to Fastify 5, with the pitfall that the parity run showed.
All rows were exercised by the RealWorld port in `examples/api-express-to-fastify/port`.

## Server and routing

| Express | Fastify | Why |
|---|---|---|
| `app.use(express.json())` | `app.removeAllContentTypeParsers()`, then `addContentTypeParser('application/json', { parseAs: 'string' }, fn)` and a `'*'` parser that leaves the body `undefined` | Fastify has a built-in `text/plain` parser that hands the handler a string. Express leaves `req.body` undefined for any content type that is not JSON, so `req.body.user` throws different errors. |
| `express.json()` strict mode, empty body | the parser returns `undefined` for an empty string and throws for a top-level primitive | `express.json()` rejects `123` and `"x"` but not an empty body. |
| default body limit 100 kb | `Fastify({ bodyLimit: 102400 })` | Fastify defaults to 1 MiB. |
| routes match case-insensitively, a trailing slash is ignored | `Fastify({ caseSensitive: false, ignoreTrailingSlash: true })` | Both are the other way round in Fastify. |
| `req.query` parsed by node `querystring` (Express 5 default "simple") | `routerOptions: { querystringParser: (s) => querystring.parse(s) }` | Repeated keys and `a[b]=1` parse differently in `fast-querystring`. |
| `router.get('/feed')` before `router.get('/:slug')` | static segments win in any order | Safe to port as it is; keep the order anyway so the file reads like the original. |
| `app.get('/*any', 404 json)` and Express's HTML page for other methods | `setNotFoundHandler`: JSON for GET, the HTML `Cannot POST /x` page for the rest | Express answers unmatched non-GET requests with its own HTML 404. |
| `cors()` | an `onRequest` hook that sets `Access-Control-Allow-Origin: *` and answers every `OPTIONS` with 204 | `@fastify/cors` answers only real preflight requests and passes other `OPTIONS` to the 404 handler. |

## Handlers, hooks and errors

| Express | Fastify | Why |
|---|---|---|
| `(req, res, next)`, `try { ... } catch (e) { next(e) }` | `async (request, reply)`, let the error propagate | `setErrorHandler` receives every thrown error, including the ones from hooks. |
| `res.json(x)` | `return x` | Fastify serialises with `JSON.stringify`, so a model's `toJSON` still applies. |
| `res.status(201).json(x)` | `reply.code(201); return x` | Return the value; do not call `reply.send` and also return. |
| route-level middleware `verifyToken` | `preHandler` hook (async, throws instead of calling `next(err)`) | The original called `next(err)` and then kept running; throwing once is the behaviour that was observable. |
| `req.loggedUser = ...` | `request.loggedUser = ...` | Plain properties on the request object work; no decorator needed for a port this size. |
| error middleware `(err, req, res, next)` | `app.setErrorHandler((err, request, reply) => ...)` | Map every error to the same status and `{errors:{body:[message]}}`; Fastify's own errors (415, 400, body limit) must go through the same mapping. |
| listen after `sequelize.sync()` was fire-and-forget | `await sync()` then `app.listen` | The port is ready only when the tables exist; the readiness probe depends on it. |

Evidence: [the proof report](../../../examples/api-express-to-fastify/results/parity-report.v0.json), the port in
[examples/api-express-to-fastify/port](../../../examples/api-express-to-fastify/port). Versions: Express 5.2, Fastify 5.x,
Node 22, Sequelize 6 (**calibrated**: the rows describe these versions).
