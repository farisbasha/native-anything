# Next.js backend to Express (and Hono)

Experimental. This page says what has been measured and what has not.

## What it does

A Next.js app often is the backend too: route handlers in `app/api`, server components that read the database,
Auth.js sessions, middleware. This pack extracts that server half into a standalone service you can call from a
mobile app or another frontend, and uses API mode to prove the new service behaves like the old one:

1. Run the original Next.js app and the new service side by side, each with its own empty database (same schema).
2. `rwa parity api` replays one request list against both: the real login flow (CSRF, session cookie), every
   handler, its failure paths, and generated edge probes.
3. It compares status, content type, `location`, JSON bodies, the end-state rows of each logical table, and who may
   call what (anonymous, a member, as written). OLD is run twice to measure a noise floor.
4. Findings come with fix hints in `findings.json` for an agent to loop on.

Start with `rwa assess <dir>`: it lists the app's API routes, server actions and middleware.

## What is proven

One sample: [next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app) (MIT, Next.js
14 App Router, NextAuth credentials with JWT sessions, Prisma, PostgreSQL), extracted into
[Express](../examples/nextjs-realworld-express) and into [Hono](../examples/nextjs-realworld-hono).

| Target | Items passing | Findings | Noise floor | Seeded defects caught |
|---|---|---|---|---|
| Express 4 | 171 of 171 | 0 | 0 of 154 differ | 10 of 12 |
| Hono 4 | 171 of 171 | 0 | 0 of 154 differ | not run |

The corpus is 48 hand-written requests plus 106 generated probes, seven logical database tables and an access
matrix. The Express and Hono services reuse the original's zod schemas and Prisma schema verbatim, and read and
write the NextAuth session cookie itself (same name, same key derivation), so a user logged in on the old app is
logged in on the new service.

Details: [examples/nextjs-realworld-express](../examples/nextjs-realworld-express/README.md),
[packs/nextjs-api-to-express](../packs/nextjs-api-to-express).

## What is not proven

- More than one app. Another Next.js backend will show other gaps.
- Reads that only server components did: the new `/api/data/*` endpoints have no old counterpart to compare.
- Server actions that mutate, file uploads, edge runtime handlers, streaming, ISR/revalidation, middleware that
  changes API behaviour (the sample's middleware only affects pages).
- Cookie attributes, response time, load, headers outside the compared list.
- Pages Router `pages/api` (the mappings cover it; the sample uses the App Router).
- Not reproduced in CI: the proof needs Docker and PostgreSQL. CI builds both services and runs their session tests.

## Add another target or another source

Another target framework (NestJS, Fastify, Koa): copy `examples/nextjs-realworld-hono`, replace the glue in
`src/routes`, `src/lib/session.ts` and `src/app.ts`, keep `queries.ts`, `validation.ts`, `mapper.ts`. Run the same
config with another `new.baseUrl`. Then write a pack with `rwa new pack <from>-to-<to> --mode api`, following
[Writing a pack](packs/WRITING-A-PACK.md); the mappings of the Express pack that do not mention Express carry over.
Another source (Remix actions, SvelteKit endpoints, Nuxt server routes): same method, new mappings.
