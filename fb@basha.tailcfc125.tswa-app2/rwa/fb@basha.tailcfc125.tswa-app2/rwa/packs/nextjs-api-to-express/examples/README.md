# Example

The reference port for this pack is [`examples/nextjs-realworld-express`](../../../examples/nextjs-realworld-express):
the backend of a Next.js 14 app (App Router route handlers, NextAuth credentials login, Prisma, PostgreSQL)
extracted into an Express service.

Copy its shape:

- `new/`: the Express service (`routes/`, `lib/`, the copied `prisma/schema.prisma`, a unit test for the session code)
- `rig/rig.sh`: starts the original and the new service in Docker, empties either database, seeds demo data
- `rewrite-anything.api.json`: the replay corpus (login flow with cookie captures, every handler and its failure
  paths), the database mapping and the one waiver
- `rig/mutants.py`: plants defects in the port and records whether the run catches them
- `results/`: the committed report and the seeded-defect table

Licence: see [LICENSE.md](LICENSE.md).
