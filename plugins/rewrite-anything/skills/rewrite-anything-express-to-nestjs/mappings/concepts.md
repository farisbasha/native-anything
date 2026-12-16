---
when: phase=port|fix, mode=api, area=global|routing|handlers|errors|auth
level: should
check: review
evidence: examples/api-express-to-nestjs/port
---
# Express to NestJS: concepts

How the Express constructs of a typical service map to NestJS 11 (on `@nestjs/platform-express`), with the trap each
one holds. Every row was used by the RealWorld port in `examples/api-express-to-nestjs/port`, which passed the proof
on its first run (436 of 436 items). A row that says "not run" names a trap taken from the Nest documentation that the
corpus did not exercise.

## Application and routing

| id | Express | NestJS | Why |
|---|---|---|---|
| nest.01 | `app.use(express.json())` | `NestFactory.create(AppModule, { bodyParser: false })`, then a middleware class that calls `express.json()` | Nest's own body parser also reads urlencoded bodies, which the original left as `undefined`. Do not set `bodyParser: false` if you use the `rawBody` option ([raw body](https://docs.nestjs.com/faq/raw-body)). |
| nest.02 | an `express.json()` error reaches the error middleware through `next(err)` | the middleware returns a promise that rejects with the error | An error passed to `next()` inside a Nest middleware goes to Express's own handler. A thrown or rejected error reaches your exception filter. Without it, a malformed JSON body got another answer than the original. Not run against the alternative; the rejecting form passed the malformed-body probes. |
| nest.03 | `app.use("/api/users", usersRouter)` | `@Controller("users")` plus `app.setGlobalPrefix("api", { exclude: [...] })` | The original also served `GET /` outside `/api`; exclude it from the prefix. |
| nest.04 | `res.status(200).json(x)` on a POST | `@HttpCode(200)` on the handler | "The response's status code is 200 by default, except for POST requests, which use 201" ([controllers](https://docs.nestjs.com/controllers)). Login, favorite and follow were POST routes that answered 200. Registration and comment creation stayed 201. |
| nest.05 | `router.get("/feed")` before `router.get("/:slug")` | declare the `@Get("feed")` method before `@Get(":slug")` | The port kept the original order and the proof passed. Not run with the order swapped. |
| nest.06 | `cors()` | `app.enableCors()` | `enableCors()` with no options ([CORS](https://docs.nestjs.com/security/cors)) gave the same answers as the original's `cors()` on the access matrix and the `OPTIONS` probes. |
| nest.07 | `app.get("/*any", 404 json)` and Express's HTML page for the other methods | in the exception filter, treat a `HttpException` with status 404 whose message starts with `Cannot ` as "no route": JSON for GET, the HTML `Cannot POST /x` page for the rest | Nest answers an unknown route with its own JSON (`statusCode`, `message`). The filter must also keep your own `NotFoundError` (a 404 "Article not found") apart from it. |

## Handlers, guards and errors

| id | Express | NestJS | Why |
|---|---|---|---|
| handlers.01 | controller `(req, res, next)` with `try { ... } catch (e) { next(e) }` | a provider method that throws, called from a thin controller method | Nest sends every thrown error to the exception filter; the `try/catch` goes away. |
| handlers.02 | `res.json(x)` | `return x` | Nest serialises an object with `res.json`, so a Sequelize model's `toJSON` still applies. |
| handlers.03 | `req.body.user` destructured in the handler | pass the request (`@Req() req`) to the provider and keep `req.body.user` | A missing body made the original throw a `TypeError` whose message quotes the expression ("of 'req.body.user' as it is undefined"). That text is in the 500 response. With `@Body() body` the text would say `body.user` and the proof reports a difference. |
| handlers.04 | route middleware `verifyToken` that sets `req.loggedUser` and lets anonymous requests through | a guard (`CanActivate`) that returns `true` and sets `req.loggedUser`, bound with `@UseGuards` on the controller | "Guards have a single responsibility: they determine whether a given request will be handled by the route handler" ([guards](https://docs.nestjs.com/guards)). This guard never refuses; each handler still checks `loggedUser` itself, as the original did. A guard runs after middleware, so the JSON body is already parsed, as in the original. |
| handlers.05 | the middleware called `next(err)` and then kept running | throw once from the guard | Throwing once gave the answers the original gave; the original's second `next()` came after the response was sent. |
| handlers.06 | error middleware `(err, req, res, next)` mapping four custom classes to 401, 403, 404, 422 and the rest to 500 | `@Catch()` with no argument, registered with `app.useGlobalFilters` | "To catch every unhandled exception, regardless of its type, leave the @Catch() decorator's parameter list empty" ([exception filters](https://docs.nestjs.com/exception-filters)). Nest's default answer is `{statusCode, message}`; the contract here is `{errors:{body:[message]}}`. |
| handlers.07 | `sequelize.sync()` was fire and forget, then `listen` | `await sync()` before `NestFactory.create` | The readiness probe polls `/api/tags`; the tables must exist when the port answers. |

Evidence: [the proof report](../../../examples/api-express-to-nestjs/results/proof-report.v0.json), the port in
[examples/api-express-to-nestjs/port](../../../examples/api-express-to-nestjs/port) and the Nest documentation pages linked
in the rows (read on 16 Dec 2026). Versions: Express 5.2, NestJS 11.x, Node 22, Sequelize 6 (**calibrated**: the rows
describe these versions). For the NestJS side of a pair from another original, see
[spring-to-nestjs](../../spring-to-nestjs/mappings/concepts.md).
