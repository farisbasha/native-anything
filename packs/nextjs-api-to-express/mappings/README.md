# Mappings and their evidence

Every mapping in this pack must point at evidence: a proof run, a sample port, or an upstream doc.
A mapping without evidence is a guess and does not belong here. Rows say per line whether they are
`proven` by the sample run, or rest on upstream docs only.

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing-and-handlers.md](routing-and-handlers.md) | Route handlers, `pages/api`, methods, bodies, errors, 405/404, redirects, edge runtime | Sample port [routes](../../../examples/api-nextjs-api-to-express/port/src/routes), [proof report](../proof/proof-report.v0.json), [Next.js route handlers](https://nextjs.org/docs/app/building-your-application/routing/route-handlers) |
| [auth-sessions.md](auth-sessions.md) | NextAuth 4 JWT sessions, CSRF, cookies, redirects, session shape | Sample port [session.ts](../../../examples/api-nextjs-api-to-express/port/src/lib/session.ts), [proof report](../proof/proof-report.v0.json), [next-auth jwt source](https://github.com/nextauthjs/next-auth/tree/v4/packages/next-auth/src/jwt) |
| [data-and-prisma.md](data-and-prisma.md) | Prisma reuse, server components and server actions, revalidation, database diff | Sample port [queries.ts](../../../examples/api-nextjs-api-to-express/port/src/lib/queries.ts), [config](../../../examples/api-nextjs-api-to-express/nextjs-vs-express.api.json), [Next.js caching](https://nextjs.org/docs/app/building-your-application/caching) |
| [runtime-and-env.md](runtime-and-env.md) | Env files, middleware, uploads, public URL, frontend routes | Sample [rig](../../../examples/api-nextjs-api-to-express/rig/rig.sh), [proof report](../proof/proof-report.v0.json) |
| [old-behaviour-kept.md](old-behaviour-kept.md) | Quirks and defects of the original that the port keeps, with the request that shows each | Sample corpus and [report](../proof/proof-report.v0.json) |
