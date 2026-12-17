---
when: phase=discover
evidence: test/fixtures/detect/nextjs
---
# Next.js: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Next.js app, from `rwa detect --json`.

## run.01 Build once, then run next start
- level: must
- check: G2

Record `build` (`next build`), run `next start`. Ports: `-p`, else `PORT`, else 3000. `basePath` prefixes all paths.
Do: `"run": {"command": "npx next start -p 4000", "evidence": {"file": "test/fixtures/detect/nextjs/package.json", "quote": "\"start\": \"next start -p 4000\""}}`.
Don't: use `next dev`; it compiles each route on the first request and answers errors with a dev overlay.

## routes.01 Take API routes from rwa routes and confirm each file
- level: must
- check: G4

Run `rwa routes . --json` first (pages, API routes per verb, server actions, middleware); set `surface.source:
"rwa-routes"`. `app/api/**/route.ts` gives one route per exported verb, `pages/api/**` the verbs its `req.method`
checks allow. Drop route groups `(x)`; write `[slug]` and `[...slug]` as `{slug}`.
Do: quote `export async function GET() { return Response.json([]); }` (test/fixtures/detect/nextjs/app/api/items/route.ts) as `GET /api/items`.
Don't: list only GET for `export default (q, r) => r.json({});` (test/fixtures/detect/next-pages-api/pages/api/hello.js); it answers every method.

## routes.02 List pages as screens with a sample per parameter
- level: must
- check: G1

Fill `surface.screens` from `app/**/page.tsx` and `pages/**` outside `pages/api`. Every path parameter gets a value
the seed creates, or fails `param-no-sample`.
Do: `{"name": "home", "route": "/", "file": "app/page.tsx", "quote": "export default function P() { return null; }"}` (test/fixtures/detect/nextjs).
Don't: list a parallel slot `@x` or an intercepting route `(.)x` as a screen; they are not URLs.

## auth.01 Find the session and how a client signs in
- level: must
- check: G1

Search `next-auth`, `getServerSession`, `cookies()`, `middleware.ts`. NextAuth credentials: `kind: "session-cookie"`,
login `POST /api/auth/callback/credentials` with a `csrfToken` from `GET /api/auth/csrf`.
Do: quote `"next-auth": "^4.24.0"` (test/fixtures/detect/nextjs/package.json), then the `authOptions` providers.
Don't: write the secret or a cookie value; record `NEXTAUTH_SECRET` in `env` by name.

## seed.01 Find the schema push, reset and seed
- level: must
- check: G2

Look for `prisma/schema.prisma`, a `prisma.seed` entry, drizzle-kit and scripts. `npx prisma migrate reset --force`
runs migrations and seed; without a migrations folder the project uses `npx prisma db push`.
Do: quote `url      = env("DATABASE_URL")` (test/fixtures/detect/nextjs/prisma/schema.prisma) and add `DATABASE_URL` to `env`.
Don't: invent a seed script; with none, add a blocking unknown.

## traps.01 Record what is not a route
- level: should
- check: review

Note server actions (`"use server"`), the `middleware.ts` matcher, `.env*` files and `trailingSlash` (see LEAVING.md).

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
