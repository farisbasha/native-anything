---
when: phase=discover
evidence: examples/api-express-to-fastify
---
# Express: discover (one `stacks[]` entry of `discovery@0` per Express service)

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

## run.01 Take run from package.json or the Dockerfile
- level: must
- check: G2

Use `scripts.start`, else the `CMD` of the project's Dockerfile. Quote the line.
Do: `"run": {"command": "node index.js", "evidence": {"file": "rig/Dockerfile.old", "quote": "CMD [\"node\",\"index.js\"]"}}`.
Don't: use `scripts.dev` with nodemon; it restarts on file changes during a proof.

## run.02 Read the port from app.listen
- level: should
- check: review

Search `.listen(` (and `bin/www`). `process.env.PORT || 3000` gives `ports: [3000]`, `env: ["PORT"]`.

## routes.01 List every route with its mount prefix
- level: must
- check: G1

Find `app.<verb>(`, `router.<verb>(` and `router.route(`. For each router, follow `app.use('<prefix>', router)` to the
file that mounts it and join the prefixes. Write paths as `{param}`: `/:slug` becomes `/{slug}`.
Do: `router.get('/:slug')` mounted at `/api/articles` gives `GET /api/articles/{slug}`.
Don't: list the router-local path `/{slug}` without its prefix.

## routes.02 Give every path parameter a sample from the seed
- level: must
- check: G1

Use an id or slug the seed creates. A parameter without one fails `param-no-sample`.
Do: `"params": [{"name": "slug", "in": "path", "sample": "how-to-train-your-dragon"}]` when the seed inserts that article.
Don't: write `"sample": "1"` without checking the seed has a row 1.

## auth.01 Find the middleware that reads the credential
- level: must
- check: G1

Search `authorization`, `jwt.verify`, `passport.authenticate`, `express-session`. Record kind, header and login route.
Do: quote `const header = req.header('authorization') ?? '';` (examples/api-laravel-express/port/src/http/auth.ts), set `kind: "jwt-bearer"`, `header: "Authorization"` (scheme `Token`).
Don't: mark a route `auth: true` by its name; only when the middleware is in its chain.

## seed.01 Find the reset and the seed the project already uses
- level: must
- check: G2

Look in scripts (`db:reset`, `migrate`, `seed`), sequelize-cli, knex, prisma and compose files. None: a blocking unknown.
Do: `{"question": "No reset script: may we recreate the database from the migrations?", "blocks": "scaffold"}`.
Don't: invent `npm run db:reset`.

## traps.01 Record the defaults clients depend on
- level: should
- check: review

Note body parser limits, `strict routing`, `case sensitive routing`, the error and 404 handlers (LEAVING.md uses them).

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
