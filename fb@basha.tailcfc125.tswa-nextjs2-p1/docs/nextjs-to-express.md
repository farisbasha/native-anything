# Next.js backend to Express (and Hono)

Experimental. This page says what has been measured and what has not.

## What it does

A Next.js app often is the backend too: route handlers in `app/api`, server components that read the database,
Auth.js sessions, middleware. This pack extracts that server half into a standalone service you can call from a
mobile app or another frontend, and uses API mode to prove the new service behaves like the old one:

1. Run the original Next.js app and the new service side by side, each with its own empty database (same schema).
2. `rwa prove api` replays one request list against both: the real login flow (CSRF, session cookie), every
   handler, its failure paths, and generated edge probes.
3. It compares status, content type, `location`, JSON bodies, the end-state rows of each logical table, and who may
   call what (anonymous, a member, as written). OLD is run twice to measure a noise floor.
4. Findings come with fix hints in `findings.json` for an agent to loop on.

Start with `rwa assess <dir>`: it lists the app's API routes, server actions and middleware.

## What is proven

One sample: [next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app) (MIT, Next.js
14 App Router, NextAuth credentials with JWT sessions, Prisma, PostgreSQL), extracted into
[Express](../examples/api-nextjs-api-to-express), [Hono](../examples/api-nextjs-api-to-hono) and [Fastify](../examples/api-nextjs-api-to-fastify).

| Target | Items passing | Findings | Noise floor | Seeded defects caught |
|---|---|---|---|---|
| Express 4 | 186 of 186 | 0 | 0 of 168 differ | 12 of 12 |
| Hono 4 | 186 of 186 | 0 | 0 of 168 differ | 12 of 12 |
| Fastify 5 | 186 of 186 | 0 | 0 of 168 differ | 12 of 12 |

The corpus is 50 hand-written requests plus 118 generated probes, seven logical database tables and an access
matrix of 11 endpoints; `Set-Cookie` names and attribute sets are compared too. The Express and Hono services reuse the original's zod schemas and Prisma schema verbatim, and read and
write the NextAuth session cookie itself (same name, same key derivation), so a user logged in on the old app is
logged in on the new service.

Details: [examples/api-nextjs-api-to-express](../examples/api-nextjs-api-to-express/README.md),
[packs/nextjs-api-to-express](../packs/nextjs-api-to-express).

## What is not proven

- More than one app. Another Next.js backend will show other gaps.
- Reads that only server components did: the new `/api/data/*` endpoints have no old counterpart to compare.
- Server actions that mutate, file uploads, edge runtime handlers, streaming, ISR/revalidation, middleware that
  changes API behaviour (the sample's middleware only affects pages).
- Cookie values and exact expiry dates (names and attribute sets are compared), response time, load, headers outside the compared list.
- Pages Router `pages/api` (the mappings cover it; the sample uses the App Router).
- Whether a pack is `verified` is decided by the proof ledger (`rwa ledger show <pack>`), not by this page. Each target has a proof folder under `examples/api-nextjs-api-to-*` that the hosted workflow `api-proof.yml` runs (Docker, PostgreSQL).

## Add another target or another source

Another target framework (NestJS, Koa, ...): copy `examples/api-nextjs-api-to-fastify` (or `-hono`, `-express`), replace the glue in
`src/routes`, `src/lib/session.ts` and `src/app.ts`, keep `queries.ts`, `validation.ts`, `mapper.ts`. Rename the containers and ports in its `rig/rig.sh` and config. Then write a pack with `rwa new pack <from>-to-<to> --mode api`, following
[Writing a pack](packs/WRITING-A-PACK.md); the mappings of the Express pack that do not mention Express carry over.
Another source (Remix actions, SvelteKit endpoints, Nuxt server routes): same method, new mappings.
