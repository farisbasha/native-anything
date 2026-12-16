---
when: phase=scaffold|port|fix
evidence: packs/nextjs-api-to-hono/mappings/routing-and-handlers.md
---
# Next.js: arriving (the port is Next.js)

## setup.01 Build, then start on the PORT variable
- level: must
- check: G8

Run `next build` once, then `next start`; it reads `PORT`.
Do: `npm run build && PORT=3001 npx next start`.
Don't: start the proof with `next dev`; it compiles on the first request and adds a dev overlay to errors.

## setup.02 Keep GET handlers dynamic
- level: must
- check: G16

Next.js 14 builds a GET `route.ts` that reads no request data once and serves that output; Next.js 15 does not.
Do: `export const dynamic = 'force-dynamic'` in each GET route that reads the database.
Don't: let `next build` freeze the seed's data into a GET answer.

## setup.03 Answer unknown paths and methods like the original
- level: must
- check: G16

Next.js answers 405 for a method the file does not export and an HTML 404 for an unknown path. Export every method
the original routes per path, and add `app/api/[...path]/route.ts` for the original's 404 body.
Do: export `GET`, `POST`, `PUT`, `PATCH` and `DELETE` from `app/api/[...path]/route.ts`, each with the original's 404.
Don't: leave the 405 in place when the original answers 404.

## setup.04 Wrap every handler with the original's error mapping
- level: must
- check: G16

Route handlers have no global error handler. Wrap each exported function so a thrown error gets the original's
status and body.
Do: `export const GET = withErrors(async (req) => ...)`.
Don't: let a throw reach Next.js; it answers an empty 500.

## setup.05 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, runs its migrations and loads the same seed as the original.
Do: `npx prisma migrate reset --force` with the seed set in `package.json` `prisma.seed`.
Don't: seed the port from a different fixture file.

## routes.01 Put each original path in its folder
- level: should
- check: review

`/api/articles/:slug` becomes `app/api/articles/[slug]/route.ts`; in Next.js 15 read it with `(await params).slug`.
Read the body with `await req.json()` only after checking the content type the original required.
