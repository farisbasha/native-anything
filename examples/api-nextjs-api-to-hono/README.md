# Example: Next.js app to Hono (API mode)

The same Next.js 14 backend as [api-nextjs-api-to-express](../api-nextjs-api-to-express) (read its README for the
original, the corpus and the limits), extracted into **Hono** (TypeScript, `@hono/node-server`) instead of Express.
It shares the corpus, the database mapping and the Docker rig layout with the Express example (`../api-nextjs-api-to-express`); only `port/` differs.

| | |
|---|---|
| Result | **171 of 171 items pass, 0 findings, noise floor 0 of 154 requests differ** ([board](results/report.html), [report](results/proof-report.v0.json), [findings](results/findings.json)) |
| Run | 16 Dec 2026, Linux box, Docker (both sides built as images by `rig/rig.sh`, PostgreSQL 17), `rwa` 0.4.0-alpha.2, `scripts/api-proof/run.sh` |
| Seeded defects | not run for Hono (the Express run has the table); the corpus is the same, so the same defects are the ones to expect |

## What was different from Express

The first Hono run was 147 of 171. Everything left was one thing: **`@hono/node-server` adds
`Content-Type: text/plain` to every response that has none**, and Next.js sends none on an empty 405, an empty 500
and a redirect. `server.ts` strips the header again for responses marked with a private header (`NO_CT` in `app.ts`).
Other differences are glue only: `c.req.json()` throws on bad JSON like `req.json()`, `onError` replaces the Express
error middleware, and no wrapper for async errors is needed. A catch-all for 405 is built from `app.routes`.

## Run it

```bash
npm ci && npm run build                   # in the repository root
scripts/api-proof/run.sh examples/api-nextjs-api-to-hono out
```

The hosted proof does the same (`gh workflow run api-proof.yml -f pair=nextjs-api-to-hono`). Containers are `rwanh-*`
on ports 18093 and 18094.

CI also builds `port/` and runs its session tests (`npm test` inside `port/`). The method for an agent is the pack
[`nextjs-api-to-hono`](../../packs/nextjs-api-to-hono).
