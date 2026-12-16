---
when: phase=plan|port|fix
evidence: packs/spring-to-nestjs/mappings/concepts.md
---
# NestJS: leaving (the original is NestJS)

Behaviour Nest gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep Nest's error body
- level: must
- check: G16

Nest's built-in filter answers `{"statusCode": 404, "message": "Cannot GET /x", "error": "Not Found"}` for an unknown
route, the exception's own body for a thrown `HttpException` (`NotFoundException('x')` gives the same three keys), and
`{"statusCode": 500, "message": "Internal server error"}` for any other error.
Do: give the port's error, 404 and 500 answers the same keys and messages.
Don't: return the target's default error page.

## keep.02 Keep the 201 of POST routes
- level: must
- check: G16

A Nest POST handler answers 201 unless it has `@HttpCode(...)`; every other method answers 200.
Do: answer 201 from each ported POST route that has no `@HttpCode`.
Don't: let the target's 200 default through.

## keep.03 Keep the ValidationPipe answers
- level: must
- check: G16

A global `ValidationPipe` answers 400 `{"statusCode": 400, "message": [...], "error": "Bad Request"}` with one
class-validator message per failed rule. `whitelist: true` strips unknown properties, `transform: true` converts types.
Do: reproduce the messages, their order and the stripping from the DTO decorators.
Don't: return the target validator's message format.

## keep.04 Keep the fields serialisation hides
- level: must
- check: G16

`ClassSerializerInterceptor` drops properties marked `@Exclude()` and applies `@Expose()` and `@Transform()`.
Do: list each DTO or entity with these decorators and send only what the original sends.
Don't: serialise the entity as it comes from the database.
Why: an `@Exclude()` password hash leaks when the port drops the interceptor.

## keep.05 Keep the order of guards and pipes
- level: should
- check: review

A request goes through middleware, guards, interceptors, pipes, then the handler. A request without a token and with
a bad body gets the guard's 401 before the pipe's 400.

## keep.06 Keep the platform's defaults
- level: should
- check: review

On `platform-express` Nest registers `express.json()` and `urlencoded` and inherits Express's case and trailing slash
matching: read stacks/express/LEAVING.md. On `platform-fastify` read stacks/fastify/LEAVING.md.
