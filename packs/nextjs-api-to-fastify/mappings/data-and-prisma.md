---
when: phase=port|fix, mode=api, area=data
level: should
check: review
evidence: examples/api-nextjs-api-to-fastify/port/src/lib/queries.ts
---
# Data layer: Prisma, server components, server actions, revalidation

| id | Next.js | Fastify | Why | Evidence |
|---|---|---|---|---|
| data.01 | `prisma/schema.prisma`, `@prisma/client` | Copy the schema file unchanged, run `prisma generate`, keep the env var names (`POSTGRES_PRISMA_URL`, `POSTGRES_URL_NON_POOLING`) | Same tables means the database diff needs one SQL text for both sides, and old and new can share a database during cutover. | proven (the logical tables compare equal with identical SQL) |
| data.02 | `globalThis.prisma` singleton guard | `export const prisma = new PrismaClient()` | The guard exists because Next.js dev reloads re-run modules. A long-lived process does not need it. | proven |
| data.03 | Data functions called by server components (`src/actions/getArticles.ts`) | Move them to `lib/queries.ts` unchanged and expose them at **new** paths (`/api/data/articles`) | A server component read has no HTTP route to preserve. New paths keep old paths meaning what they meant (a `GET` on an old PUT-only path stays 405). | proven for the shared function (`getArticle` is also called by the favorite handlers); the new paths have no counterpart on the old side |
| data.04 | `'use server'` functions | Same: a function becomes a `POST`/`GET` endpoint with explicit validation | A server action is an RPC endpoint with an unguessable id. Re-check its auth: it was callable by anyone who could post to the page. | sample has one `'use server'` data function; actions that mutate are not in the sample |
| data.05 | `revalidatePath(...)`, `revalidateTag(...)` after a write | Drop them, or call a revalidate endpoint of the frontend (`REVALIDATE_URL`) when a Next.js frontend still serves cached pages | Fastify has no page cache. A mobile client re-fetches. | implemented in `lib/revalidate.ts`, **not exercised** by the proof run (no frontend attached) |
| data.06 | `unstable_cache`, `fetch(..., { next: { revalidate } })` | In-process cache or none | Not in the sample. Measure before adding a cache. | upstream docs only |
| data.07 | `prisma.$transaction` | Same call | Same ORM, same semantics. | not in the sample |
| data.08 | `date.toISOString()` in a mapper | Same | Dates in JSON are strings; keep the mapper, the clients depend on its shape. | proven |

## Database comparison

Both services use the same schema, so one query per logical table serves both sides
(`examples/api-nextjs-api-to-fastify/nextjs-vs-fastify.api.json`, key `db`). Choose natural keys that do not
depend on generated ids (author + title, article + tag). The comparison reads the **end state** after each
run, so a row created and deleted in the same run is invisible. Add checks for such cases if they matter.
