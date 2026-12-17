# Example

The reference port for this pack is [`examples/api-nextjs-api-to-express`](../../../examples/api-nextjs-api-to-express):
the backend of a Next.js 14 app (App Router route handlers, NextAuth credentials login, Prisma, PostgreSQL)
extracted into an Express service.

Copy its shape:

- `port/`: the Express service (`routes/`, `lib/`, the copied `prisma/schema.prisma`, a unit test for the session code)
- `proof.json`, `pins.env`, `rig/rig.sh` and the two Dockerfiles: the proof folder the hosted workflow runs (original built from its pinned commit, port built from `port/`); `rig/dev.sh` is the fast loop
- `nextjs-vs-express.api.json`: the replay corpus (login flow with cookie captures, every handler and its failure
  paths), the database mapping and the one waiver
- `rig/mutants.json`: the planted defects; `scripts/api-proof/mutants.mjs` plants them one by one and records whether the run catches them
- `results/`: the committed report and the seeded-defect table

Licence: see [LICENSE.md](LICENSE.md).
