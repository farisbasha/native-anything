---
when: phase=scaffold|port|fix
evidence: examples/api-express-to-hono/port/index.js
---
# Hono: arriving (the port is Hono)

## setup.01 Serve on the PORT variable and all interfaces
- level: must
- check: G8

On Node, `serve({ fetch: app.fetch, port: Number(PORT), hostname: "0.0.0.0" })` from `@hono/node-server`, started by
`"start": "node dist/src/server.js"` after a build.
Do: `PORT=3001 npm start`.
Don't: run `tsx watch` or rely on the adapter's default host; a container needs `0.0.0.0`.

## setup.02 Read the body only where the original did
- level: must
- check: G16

Hono has no body parser. Add one middleware that reads the content types the original parses, with its size limit.
Do: copy `bodyParser` of examples/api-express-to-hono/port/middleware/body.js for an Express original.
Don't: call `c.req.json()` for every request when the original left non-JSON bodies undefined.

## setup.03 Set notFound and onError shaped like the original
- level: must
- check: G16

`app.notFound` and `app.onError` give the original's status, body and content type. When the original answers 405
for a known path, add `app.all(path, ...)` for each path in `app.routes` after mounting the routers.
Do: start from examples/api-nextjs-api-to-hono/port/src/app.ts.
Don't: leave Hono's `text/plain` 404 and 500 in place.

## setup.04 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, runs its migrations and loads the same seed as the original.
Do: await the migrations before `serve`, so ready means tables exist.
Don't: seed the port from a different fixture file.

## setup.05 Strip the content type the Node adapter adds
- level: should
- check: review

When the original sends an empty 405, 500 or redirect without a content type, mark the response and drop the header
in `server.ts`, as examples/api-nextjs-api-to-hono/port/src/server.ts does.

## serve.01 Mount routers at the original's full paths and rules
- level: should
- check: review

Use `app.route('<prefix>', sub)` per original prefix and register static routes before `/:param` ones. Use
`new Hono({ strict: false })` when the original ignores a trailing slash.
