---
when: phase=port|fix, mode=api
level: must
check: review
evidence: https://nextjs.org/docs/app/guides/migrating/app-router-migration
---
# API routes to route handlers

Upstream rules (**docs**) until the first application's proof confirms them. Keep every answer of the original: status,
body, `Allow`, error texts.

| id | Pages Router | App Router | Why |
|---|---|---|---|
| api.01 | `pages/api/teams/[slug]/members.ts` with `export default handler(req, res)` | `app/api/teams/[slug]/members/route.ts` exporting one function per method (`GET`, `PUT`, ...) | "`pages/api/*` API Routes have been replaced with the `route.js` (Route Handler) special file." |
| api.02 | `res.status(n).json(x)` | `NextResponse.json(x, { status: n })` | Route handlers use the Web `Request` and `Response` APIs. |
| api.03 | `req.query.slug` (segment) and `req.query.memberId` (search parameter) in one object | `(await params).slug` and `new URL(req.url).searchParams.get('memberId')` | The two sources are separate in route handlers, as in pages (nav.02). |
