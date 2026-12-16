# Example: Next.js app to Fastify (API mode)

The same Next.js 14 backend as [api-nextjs-api-to-express](../api-nextjs-api-to-express) (read its README for the original,
the corpus and the limits), extracted into **Fastify 5** (TypeScript) instead of Express. It shares the corpus, the
database mapping and the rig layout with the Express and Hono examples; only `port/` differs.

| | |
|---|---|
| Result | **171 of 171 items pass, 0 findings (one waiver, the same as the other targets), noise floor 0 of 154 requests differ** ([board](results/report.html), [report](results/proof-report.v0.json), [findings](results/findings.json)) |
| Run | 16 Dec 2026, Linux box, Docker (both sides built as images by `rig/rig.sh`, PostgreSQL 17), `rwa` 0.4.0-alpha.2, `scripts/api-proof/run.sh`. The first run of the first version of the port passed. |
| Seeded defects | not run for Fastify (the Express run has the table); the corpus is the same, so the same defects are the ones to expect |

## What is different from Express and Hono

- Bodies: a catch-all content type parser hands the raw text to the handlers (`lib/http.ts`), because Next.js ignores the
  request content type and Fastify would answer 415 or 400 first.
- 405 versus 404: Fastify sends a known path with an unknown method to the not-found handler. The `onRoute` hook collects
  the registered paths and `setNotFoundHandler` answers an empty 405 for them (`app.ts`).
- Empty responses carry no content type without any workaround (the Hono Node adapter needs one).
- Handlers are `async (req, reply) => ...` inside one plugin per route folder; the session code reads and sets cookies
  through `req.headers.cookie` and `reply.header('set-cookie', ...)`.

## Run it

```bash
npm ci && npm run build                   # in the repository root
scripts/api-proof/run.sh examples/api-nextjs-api-to-fastify out
```

Containers are `rwanf-*` on ports 18097 and 18098. The hosted proof does the same
(`gh workflow run api-proof.yml -f pair=nextjs-api-to-fastify`). CI also builds `port/` and runs its session tests
(`npm test` inside `port/`). The method for an agent is the pack
[`nextjs-api-to-fastify`](../../packs/nextjs-api-to-fastify).
