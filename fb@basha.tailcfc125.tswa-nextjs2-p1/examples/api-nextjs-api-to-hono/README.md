# Example: Next.js app to Hono (API mode)

The same Next.js 14 backend as [api-nextjs-api-to-express](../api-nextjs-api-to-express) (read its README for the
original, the corpus and the limits), extracted into **Hono** (TypeScript, `@hono/node-server`) instead of Express.
It shares the corpus, the database mapping and the Docker rig layout with the Express example (`../api-nextjs-api-to-express`); only `port/` differs.

| | |
|---|---|
| Result | **186 of 186 items pass, 0 findings (two findings under the one waiver for the Next.js page route and its locale cookie), noise floor 0 of 168 requests differ** ([board](results/report.html), [report](results/proof-report.v0.json), [findings](results/findings.json)). The corpus and the checks are the Express ones: 50 hand-written requests, 118 generated probes, 7 tables, 11 matrix endpoints, `Set-Cookie` attribute sets compared |
| Run | 17 Dec 2026, Linux box, Docker (both sides built as images by `rig/rig.sh`, PostgreSQL 17), `scripts/api-proof/run.sh` with default flags (probes on, 1 noise run), alternate ports through `RWA_RIG_PORT_OLD`/`RWA_RIG_PORT_NEW` |
| Seeded defects | **12 of 12 caught** (baseline with no defect: 0 findings), probes on, `--noise-runs 0`: [table](results/mutants.json), defects [`rig/mutants.json`](rig/mutants.json) (the Express table translated to this port), runner [`scripts/api-proof/mutants.mjs`](../../scripts/api-proof/mutants.mjs) |

## What was different from Express

The first Hono run was 147 of 171. Everything left was one thing: **`@hono/node-server` adds
`Content-Type: text/plain` to every response that has none**, and Next.js sends none on an empty 405, an empty 500
and a redirect. `server.ts` strips the header again for responses marked with a private header (`NO_CT` in `app.ts`).
Other differences are glue only: `c.req.json()` throws on bad JSON like `req.json()`, `onError` replaces the Express
error middleware, and no wrapper for async errors is needed. A catch-all for 405 is built from `app.routes`.

With the cookie comparison switched on (`normalise.cookies`) this port, like the others, had to learn to set the callback-url cookie on every auth request, renew the session cookie on a session read and clear it on sign out only when one was sent; see [the Express README](../api-nextjs-api-to-express/README.md#what-the-stricter-checks-found-and-fixed).

zod 4 changed the default error wording (`Required` became `Invalid input: expected object, received undefined`, and so on); the ports pin the zod 3 text the original answers with (`src/lib/validation.ts`, pinned by `port/test/validation.test.ts`).


## Run it

```bash
npm ci && npm run build                   # in the repository root
scripts/api-proof/run.sh examples/api-nextjs-api-to-hono out
```

The hosted proof does the same (`gh workflow run api-proof.yml -f pair=nextjs-api-to-hono`). Containers are `rwanh-*`
on ports 18093 and 18094 (`RWA_RIG_PREFIX`, `RWA_RIG_PORT_OLD`, `RWA_RIG_PORT_NEW` change them). The seeded-defect check is
`node scripts/api-proof/mutants.mjs examples/api-nextjs-api-to-hono`.

CI also builds `port/` and runs its session tests (`npm test` inside `port/`). The method for an agent is the pack
[`nextjs-api-to-hono`](../../packs/nextjs-api-to-hono).
