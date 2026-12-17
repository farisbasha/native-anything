# Notice

Parts of this port are copied from [vas3k/TaxHacker](https://github.com/vas3k/TaxHacker), commit
`97f8a59af4361b8e772752204617098e17f299e2`, MIT licence (Copyright (c) 2025 Vasily Zubarev). The licence text is
`../LICENSE-original`. Every copied file starts with a comment that says so and lists what was changed.

| Copied | Changes |
|---|---|
| `prisma/schema.prisma`, `prisma/migrations/`, `prisma.config.ts` | none |
| `src/forms/*`, `src/lib/{files,uploads,actions,db}.ts`, `src/lib/previews/*` | `"use server"` line removed |
| `src/models/*` | `"use server"` removed; React's `cache()` replaced by an identity function; `users.ts` and `settings.ts` cut down to what the port uses |
| `src/actions/*` | server action code; `"use server"` and `revalidatePath()` removed, the LLM test action left out |
| `src/routes/{download,static-file,preview,export}.ts` | Next.js route files turned into plain functions; the ZIP export is not ported |
| `src/lib/{auth,config,utils}.ts` | no Next.js, no e-mail sending; the better-auth options are the original's |

New code (not from the original): `src/app.ts`, `src/server.ts`, `src/routes/{api,helpers}.ts`, `src/lib/{request-context,react-cache}.ts`, `test/`.
