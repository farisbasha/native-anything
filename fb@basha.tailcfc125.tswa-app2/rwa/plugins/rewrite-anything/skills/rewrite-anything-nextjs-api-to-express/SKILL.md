---
name: rewrite-anything-nextjs-api-to-express
description: Extract the backend of a Next.js app (route handlers in app/api, pages/api, server actions, middleware, Auth.js sessions) into a standalone Express service in TypeScript and prove it behaves the same with `rwa parity api` (responses, database state, access matrix). Use when asked to move a Next.js app's API to Express, split the backend from a Next.js app, or serve a mobile client from a Next.js backend.
---

# rewrite-anything pack: Next.js API to Express

You move the server half of a Next.js app into an Express service. The original keeps running as the reference.
`rwa parity api` replays one request list against both, then compares status, headers, JSON bodies, what ended up
in the database and who may call what. An endpoint is done when the report shows no finding for it.

Status: experimental. Proven on one sample app (see `proof/README.md`). Not proven: server actions that return
React elements, streaming responses, edge runtime handlers, file uploads, ISR cache behaviour. Say so in your report.

Requirements: Node 20+, Docker, a database the original can use (the sample uses PostgreSQL), a Linux machine.
Never run the parity loop against production: it sends writes.

## Guardrails

- **Do not change the Next.js app.** It is the reference. Read it; run it unchanged.
- **Keep the database schema.** Reuse the original ORM schema (Prisma, Drizzle) and the same tables. A migration
  of the data model is a second project; do it after parity.
- **Preserve behaviour first, fix it later.** A handler that looks wrong (no auth check, a validation that
  demands a field the client never sends) is reported to the owner and kept as is, with a comment `sic`. Add an
  opt-in switch for the fix, never a silent change. `parity` calls a changed status or body a finding.
- **The same secrets and cookie format.** If sessions are Auth.js JWTs, read and write the same cookie with the
  same secret, so a user logged in on the old app is logged in on the new one (`mappings/auth-sessions.md`).
- **Honest results.** A waiver needs a written reason (for example "page route of the frontend, not the API").
  Never waive a difference in a status code, a body or a database column to get a pass.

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
9. **Report.** Keep `parity-report.v0.json`, `findings.json` and the list of waivers with the port.

## What the check can and cannot see

- It sees status, content type, `location`/`allow`, JSON bodies, end-state database rows through your SQL,
  and the access matrix for the methods you allow it to send.
- It does not see: cookie attributes (HttpOnly, SameSite), response time, headers outside the compared list,
  intermediate database states, ISR/cache behaviour, behaviour under load, anything the corpus never sends.
- Endpoints that exist only on the new side cannot be compared over HTTP. Test them with the same data functions.
