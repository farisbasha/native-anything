# Example: Next.js app to Fastify (API mode)

The same Next.js 14 backend as [api-nextjs-api-to-express](../api-nextjs-api-to-express) (read its README for the original,
the corpus and the limits), extracted into **Fastify 5** (TypeScript) instead of Express. It shares the corpus, the
database mapping and the rig layout with the Express and Hono examples; only `port/` differs.

| | |
|---|---|
| Result | **186 of 186 items pass, 0 findings (two findings under the one waiver for the Next.js page route and its locale cookie), noise floor 0 of 168 requests differ** ([board](results/report.html), [report](results/proof-report.v0.json), [findings](results/findings.json)). The corpus and the checks are the Express ones: 50 hand-written requests, 118 generated probes, 7 tables, 11 matrix endpoints, `Set-Cookie` attribute sets compared |
| Run | 17 Dec 2026, Linux box, Docker (both sides built as images by `rig/rig.sh`, PostgreSQL 17), `scripts/api-proof/run.sh` with default flags (probes on, 1 noise run), alternate ports through `RWA_RIG_PORT_OLD`/`RWA_RIG_PORT_NEW` |
| Seeded defects | **12 of 12 caught** (baseline with no defect: 0 findings), probes on, `--noise-runs 0`: [table](results/mutants.json), defects [`rig/mutants.json`](rig/mutants.json) (the Express table translated to this port), runner [`scripts/api-proof/mutants.mjs`](../../scripts/api-proof/mutants.mjs) |

## What is different from Express and Hono

- Bodies: a catch-all content type parser hands the raw text to the handlers (`lib/http.ts`), because Next.js ignores the
  request content type and Fastify would answer 415 or 400 first.
- 405 versus 404: Fastify sends a known path with an unknown method to the not-found handler. The `onRoute` hook collects
  the registered paths and `setNotFoundHandler` answers an empty 405 for them (`app.ts`).
- Empty responses carry no content type without any workaround (the Hono Node adapter needs one).
- Handlers are `async (req, reply) => ...` inside one plugin per route folder; the session code reads and sets cookies
  through `req.headers.cookie` and `reply.header('set-cookie', ...)`.

With the cookie comparison switched on (`normalise.cookies`) this port, like the others, had to learn to set the callback-url cookie on every auth request, renew the session cookie on a session read and clear it on sign out only when one was sent; see [the Express README](../api-nextjs-api-to-express/README.md#what-the-stricter-checks-found-and-fixed).

zod 4 changed the default error wording (`Required` became `Invalid input: expected object, received undefined`, and so on); the ports pin the zod 3 text the original answers with (`src/lib/validation.ts`, pinned by `port/test/validation.test.ts`).


## Run it

```bash
npm ci && npm run build                   # in the repository root
scripts/api-proof/run.sh examples/api-nextjs-api-to-fastify out
```

Containers are `rwanf-*` on ports 18097 and 18098 (`RWA_RIG_PREFIX`, `RWA_RIG_PORT_OLD`, `RWA_RIG_PORT_NEW` change them). The seeded-defect check is `node scripts/api-proof/mutants.mjs examples/api-nextjs-api-to-fastify`. The hosted proof does the same
(`gh workflow run api-proof.yml -f pair=nextjs-api-to-fastify`). CI also builds `port/` and runs its session tests
(`npm test` inside `port/`). The method for an agent is the pack
[`nextjs-api-to-fastify`](../../packs/nextjs-api-to-fastify).
