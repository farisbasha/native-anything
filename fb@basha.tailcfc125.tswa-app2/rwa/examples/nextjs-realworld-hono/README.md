# Example: Next.js app to Hono (API mode)

The same Next.js 14 backend as [nextjs-realworld-express](../nextjs-realworld-express) (read its README for the
original, the corpus and the limits), extracted into **Hono** (TypeScript, `@hono/node-server`) instead of Express.
It shares the corpus, the database mapping and the Docker rig with the Express example; only `new/` differs.

| | |
|---|---|
| Result | **171 of 171 items pass, 0 findings, noise floor 0 of 154 requests differ** ([board](results/nextjs-vs-hono/report.html), [report](results/nextjs-vs-hono/parity-report.v0.json), [findings](results/nextjs-vs-hono/findings.json)) |
| Run | 16 Dec 2026, Linux box, Docker, same rig and corpus as the Express run |
| Seeded defects | not run for Hono (the Express run has the table); the corpus is the same, so the same defects are the ones to expect |

## What was different from Express

The first Hono run was 147 of 171. Everything left was one thing: **`@hono/node-server` adds
`Content-Type: text/plain` to every response that has none**, and Next.js sends none on an empty 405, an empty 500
and a redirect. `server.ts` strips the header again for responses marked with a private header (`NO_CT` in `app.ts`).
Other differences are glue only: `c.req.json()` throws on bad JSON like `req.json()`, `onError` replaces the Express
error middleware, and no wrapper for async errors is needed. A catch-all for 405 is built from `app.routes`.

## Run it

```bash
cd examples/nextjs-realworld-express && export RIG_DIR=$PWD && bash rig/rig.sh fetch-old
NEW_SRC=$PWD/../nextjs-realworld-hono/new bash rig/rig.sh up
npx rewrite-anything parity api --config ../nextjs-realworld-hono/rewrite-anything.api.json
bash rig/rig.sh down
```

CI builds `new/` and runs its session tests (`npm test` inside `new/`). The method for an agent is the pack
[`nextjs-api-to-hono`](../../packs/nextjs-api-to-hono).
