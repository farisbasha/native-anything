---
when: phase=discover
evidence: examples/api-express-to-fastify/port
---
# Fastify: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Fastify service, from `rwa detect --json`.

## run.01 Take run from package.json or the Dockerfile
- level: must
- check: G2

Use `scripts.start`, else the `CMD` of the project's Dockerfile. Quote the line. Take `ports` from `.listen(`
(`fastify.listen({ port: 3100 })` gives `[3100]`) and note its `host`: Fastify binds to localhost unless one is set.
Do: `"run": {"command": "node index.js", "evidence": {"file": "test/fixtures/detect/fastify/package.json", "quote": "\"start\": \"node index.js\""}}`.
Don't: use a `dev` script with `--watch` or nodemon; it restarts on file changes during a proof.

## routes.01 List every route with its plugin prefix
- level: must
- check: G1

Find `fastify.<verb>(`, `app.<verb>(` and `fastify.route({ method, url })`. For each plugin, follow
`fastify.register(plugin, { prefix: '/x' })` to where it is registered and join the prefixes, nested ones included.
Write paths as `{param}`: `/:slug` becomes `/{slug}`.
Do: quote `app.get("/api/articles/:slug", { preHandler: verifyToken }, articles.singleArticle);` (examples/api-express-to-fastify/port/index.js) as `GET /api/articles/{slug}`.
Don't: list a plugin-local path without the `prefix` it is registered under.

## routes.02 Give every path parameter a sample from the seed
- level: must
- check: G1

Use an id or slug the seed creates. A parameter without one fails `param-no-sample`.
Do: `{"name": "slug", "in": "path", "sample": "<a slug the seed inserts>"}`.
Don't: invent a value the seed never creates.

## auth.01 Find the hook that reads the credential
- level: must
- check: G1

Search `onRequest`, `preHandler`, `request.jwtVerify()` (`@fastify/jwt`), `@fastify/auth`, `@fastify/session`. A hook
added inside a registered plugin covers only that plugin's routes.
Do: quote `const token = headers.authorization.split(" ")[1];` (examples/api-express-to-fastify/port/middleware/authentication.js) and set `kind: "jwt-bearer"`.
Don't: mark a route `auth: true` unless the hook is in its scope.

## seed.01 Find the migration, reset and seed the project already uses
- level: must
- check: G2

Look in scripts (`db:reset`, `migrate`, `seed`), prisma, knex, sequelize-cli, drizzle-kit and compose files. Code
that builds tables at start is `migrate` evidence. None of them: a blocking unknown.
Do: quote `await sequelize.sync({ alter: true });` (examples/api-express-to-fastify/port/index.js) for `migrate`.
Don't: invent `npm run db:reset`.

## traps.01 Record the defaults clients depend on
- level: should
- check: review

Note `bodyLimit`, router options, content type parsers, response schemas and the error and 404 handlers (LEAVING.md).

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
