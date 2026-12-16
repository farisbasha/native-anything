---
name: rewrite-anything-express-to-hono
description: Port an Express backend to Hono one endpoint at a time and check every response and every database row against the original with `rwa parity api`. Use when asked to rewrite, migrate or port an Express service (or some of its endpoints) to Hono.
---

# Express to Hono

You port a running Express service to Hono. The original keeps running as the reference; `rwa parity api`
replays one request corpus against both and compares status, headers, body, database rows and the permission
matrix. An endpoint is done when the same request returns the same response from both services, the rows each
side stored are the same, and the access matrix shows no new open door. Never edit the original, a tolerance or a
waiver to get a pass.

Status: experimental until a maintainer runs the hosted proof on this branch and commits the run (see `proof/README.md`). The proof here was
measured on one pair (the RealWorld backend, 19 endpoints, Postgres through Sequelize). It does not cover
streaming, uploads, websockets, background jobs or performance.

## Guardrails

- **Do not change the original service.** Read it, run it, never edit it.
- **Keep the data layer first.** If the original uses an ORM or a query layer that works outside Express (Sequelize,
  Prisma, Knex, TypeORM), keep it and port only the HTTP layer. The database rows then match by construction and the
  check can spend its effort on the HTTP behaviour. Change the data layer in a second, separate port.
- **Reproduce before you improve.** Hono is built on the Fetch API (`Request`/`Response`), has no body-parser stage and is case-sensitive. Every place the
  original is lax (accepts any content type, answers 500 with the error message, returns its own 404 page) is
  behaviour clients may depend on. Reproduce it, list it in `MAPPING.md`, and fix it in a later change that the report
  will show as an intended difference.
- **A waiver needs a reason a reader can verify.** One waiver is accepted without discussion: a request whose
  variable could not be captured on either side because the original itself fails earlier in the flow
  (`mappings/behaviour-to-keep.md`, last row). Never waive a difference between the two sides.
- Keep a `MAPPING.md` next to the new service: every original file, the new file, every rule used.

## Method

1. **Inventory.** List the routes (`app.use`, routers, `app.get/post/...`), the middleware order, the models and the
   places that read `req.body`, `req.query`, `req.params`, `req.headers`. Note the global behaviour: CORS, body size
   limit, JSON strictness, case sensitivity, trailing slashes, the 404 page, the error handler.
2. **Run the original once.** Build it from its pinned commit in a container with its own database, call it with the
   corpus, and read the exchanges (`exchanges/old.jsonl` of a run). Do this before you write a line of the port.
3. **Scaffold the Hono service.** Same port, same environment variables, same database config. Register routes with
   the same paths and methods. Create the app with `new Hono({ strict: false })`, add a body middleware with a limit equal to the
   original's, and parse the query with node's `querystring` (`mappings/concepts.md`). Hono routes are case-sensitive;
   Express's are not (`mappings/behaviour-to-keep.md`, last row).
4. **Port the global behaviour next**, before any endpoint: content-type parsers, error handler, not-found handler,
   CORS. These cause most of the differences a first run shows.
5. **Port one endpoint.** Move the controller, replacing `(req, res, next)` with `(c)` and `res.json(x)`
   with `return c.json(x)` (or `c.status(n)` first). Keep the statement order: it decides which error message a
   malformed request produces.
6. **Compare.** `npx rewrite-anything parity api --config <config>`. Each finding names the request, what differs
   and a fix hint. Fix one cause per run. Use `--no-probes --noise-runs 0` for a fast loop, and the full run for the
   proof.
7. **Report.** Keep the report, the board and the exchanges with the port. Say what the corpus does not reach.

## Where to run it

Run the proof in containers on a CI runner or a throw-away host, never against production: the corpus writes and
deletes. `docs/api-proofs.md` in the rewrite-anything repository describes the hosted workflow that does it.
