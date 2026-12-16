---
name: rewrite-anything-nextjs-api-to-express
description: Extract the backend of a Next.js app (route handlers in app/api, pages/api, server actions, middleware, Auth.js sessions) into a standalone Express service in TypeScript and prove it behaves the same with `rwa prove api` (responses, database state, access matrix). Use when asked to move a Next.js app's API to Express, split the backend from a Next.js app, or serve a mobile client from a Next.js backend.
---

# rewrite-anything pack: Next.js API to Express

You move the server half of a Next.js app into an Express service. The original keeps running as the reference.
`rwa prove api` replays one request list against both, then compares status, headers, JSON bodies, what ended up
in the database and who may call what. An endpoint is done when the report shows no finding for it.

Status: shown by `rwa pack check` (computed from the proof ledger, not typed here). Proven on one sample app (see `proof/README.md`). Not proven: server actions that return
React elements, streaming responses, edge runtime handlers, file uploads, ISR cache behaviour. Say so in your report.

Requirements: Node 20+, Docker, a database the original can use (the sample uses PostgreSQL), a Linux machine.
Run the proof loop against a throw-away database, not production: it sends writes.

## How to work

The rewrite-anything kernel (K1 to K10) applies: the proof decides, a person decides waivers.
Don't: edit the Next.js app, a tolerance or a waiver to get a pass (K2, K4).

If your `rwa` has the `next` command, run `rwa next`: it names the step and prints the rules of this pack for the
unit you port. Otherwise follow the method below and read the rule files in the table.

## Method

1. **Inventory.** `npx rewrite-anything assess <dir>` lists API routes, server actions, middleware, auth and ORM.
   Read every `route.ts` / `pages/api` file, `middleware.ts`, the auth config and the data functions that
   server components call (`src/actions`, `lib/data`). Write the list into `MAPPING.md`.
2. **Decide the surface.** Route handlers become Express routes with the same method, path and body. Reads that
   only server components did (no HTTP route) become new endpoints in their own prefix (`/api/data/...`), so the
   old paths keep their old meaning. Middleware that only redirects pages stays with the frontend.
3. **Run the original once.** Next.js, the database and a way to empty it (`rig/rig.sh reset`). Use the same public
   URL (`NEXTAUTH_URL`) for both services so redirects compare equal. Probe the odd cases by hand with `curl -i`
   before you write code: 405 vs 404, redirect vs JSON on failure, what an unknown body does.
4. **Scaffold Express.** One router per route folder, one `lib/` for what the handlers share (response helpers,
   session, mapper, validation). Copy zod schemas and Prisma calls verbatim; change only the glue
   (`mappings/routing-and-handlers.md`).
5. **Write the corpus.** A request list that logs in through the real flow (cookie captures), covers every handler,
   its failure paths and the unauthenticated case. `snippets/` has the shape for a session-cookie login.
6. **Map the database.** One SQL query per logical table, the same text for both sides when the schema is shared
   (`snippets/api-config.md`).
7. **Run, read `findings.json`, fix NEW, run again.** Fix one cause per iteration. Stop after about 15 loops on one
   endpoint and report what is left.
8. **Prove the check can fail.** Plant defects in the port (`examples/` has a script) and confirm the run catches
   them; list the ones it cannot catch.
9. **Report.** Keep `proof-report.v0.json`, `findings.json` and the list of waivers with the port.

## Rules in this pack

Ids are short; the full id is `nextjs-api-to-express/<id>`. Cite them in your mapping rows.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (7) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (8) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (8) |
| [mappings/auth-sessions.md](mappings/auth-sessions.md) | port, fix | auth | `auth.*` (13) |
| [mappings/data-and-prisma.md](mappings/data-and-prisma.md) | port, fix | data | `data.*` (8) |
| [mappings/old-behaviour-kept.md](mappings/old-behaviour-kept.md) | port, fix | all | `keep.*` (9) |
| [mappings/routing-and-handlers.md](mappings/routing-and-handlers.md) | port, fix | global, routing, handlers | `routing.*` (12) |
| [mappings/runtime-and-env.md](mappings/runtime-and-env.md) | scaffold, port, fix | all | `runtime.*` (7) |

## What the check can and cannot see

- It sees status, content type, `location`/`allow`, JSON bodies, end-state database rows through your SQL,
  and the access matrix for the methods you allow it to send.
- It does not see: cookie attributes (HttpOnly, SameSite), response time, headers outside the compared list,
  intermediate database states, ISR/cache behaviour, behaviour under load, anything the corpus never sends.
- Endpoints that exist only on the new side cannot be compared over HTTP. Test them with the same data functions.
