---
when: phase=scaffold|port|fix
evidence: examples/api-express-to-fastify/port/index.js
---
# Fastify: arriving (the port is Fastify)

## setup.01 Listen on the PORT variable and all interfaces
- level: must
- check: G8

Give the port `"start": "node index.js"` and `await app.listen({ port: Number(PORT), host: "0.0.0.0" })`.
Do: `PORT=3001 npm start`.
Don't: leave out `host`; Fastify then binds to localhost and the proof cannot reach it in a container.

## setup.02 Register the body parsers the original has, no more
- level: must
- check: G16

Call `app.removeAllContentTypeParsers()`, then add a parser for each content type the original reads. Set
`bodyLimit` to the original's limit (Express: 102400).
Do: copy the `application/json` and `'*'` parsers of examples/api-express-to-fastify/port/index.js.
Don't: keep Fastify's `text/plain` parser when the original leaves that body undefined.
Why: the first express-to-fastify run had 6 findings from this alone.

## setup.03 Route every error through one handler shaped like the original
- level: must
- check: G16

`app.setErrorHandler` maps every error, Fastify's own 400, 413 and 415 included, to the original's status and body.
`app.setNotFoundHandler` gives the original's 404 per method.
Do: start from examples/api-express-to-fastify/port/middleware/errorHandler.js.
Don't: let Fastify's default `{"statusCode", "error", "message"}` body reach a client.

## setup.04 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, runs its migrations and loads the same seed as the original.
Do: call `await sequelize.sync()` (or the migrations) before `app.listen`, so ready means tables exist.
Don't: seed the port from a different fixture file.

## routes.01 Match the original's path rules before porting routes
- level: should
- check: review

Set `routerOptions: { caseSensitive, ignoreTrailingSlash, querystringParser }` to what the original does, and mount
each original prefix with `app.register(plugin, { prefix })`.

## routes.02 Return the value or send it, once
- level: should
- check: review

In an `async` handler `return x`, or `reply.send(x)` and `return reply`. Set the status with `reply.code(201)`. Add
a `response` schema only when it lists every field the original sends.
