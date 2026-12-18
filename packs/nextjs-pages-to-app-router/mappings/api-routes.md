---
when: phase=port|fix, mode=api
level: must
check: review
evidence: https://nextjs.org/docs/app/guides/migrating/app-router-migration
---
# API routes to route handlers

api.01 to api.03 are from the migration guide; api.04 and later come from the first application (port log entries named in
`proof/PORT-LOG.md`, helpers in `examples/api-nextjs-pages-to-app-router/port/lib/route.ts`). Keep every answer of the original:
status, body, `Allow`, error texts.

| id | Pages Router | App Router | Why |
|---|---|---|---|
| api.01 | `pages/api/teams/[slug]/members.ts` with `export default handler(req, res)` | `app/api/teams/[slug]/members/route.ts` exporting one function per method (`GET`, `PUT`, ...) | "`pages/api/*` API Routes have been replaced with the `route.js` (Route Handler) special file." |
| api.02 | `res.status(n).json(x)` | `NextResponse.json(x, { status: n })` | Route handlers use the Web `Request` and `Response` APIs. |
| api.03 | `req.query.slug` (segment) and `req.query.memberId` (search parameter) in one object | `(await params).slug` and `new URL(req.url).searchParams.get('memberId')` | The two sources are separate in route handlers, as in pages (nav.02). |
| api.04 | a `switch (req.method)` whose `default:` answers 405 JSON with `Allow` | export all seven methods (`GET`, `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`); the ones the switch did not handle answer the old 405 | The App Router answers an unexported method with its own empty 405, `OPTIONS` with 204 and `HEAD` from `GET`. The original answered `OPTIONS` and `HEAD /api/teams` with its JSON 405 (port log 8). |
| api.05 | `req.query` (search parameters and dynamic segments in one object, segments win) | build the same object once: `{ ...searchParams, ...await params }` (`queryOf`) | Validation schemas and access helpers were written against the merged object. |
| api.06 | Next.js' body parser (runs before the handler, for every method) | parse first: JSON for `application/json` (empty body `{}`), an object for form posts, text otherwise; a broken JSON body answers `400` with status text and body `Invalid JSON` and **no** Content-Type (send bytes, not a string) | Measured on the original: `PATCH /api/teams` with `{bad` gave that 400 before any check (port log 7). A route handler that calls `req.json()` throws instead. |
| api.07 | the `catch` of each handler: `{ error: { message } }` with `error.status \|\| 500` | one shared wrapper that turns a thrown error into the same answer | A thrown error without `status` (for example `new Error('Unauthorized')`) stays a 500 with its message: keep it. |
| api.08 | `res.redirect(url)` | `307`, `Location: url` and the URL as the body, no Content-Type | That is what Next.js' `res.redirect` wrote; `NextResponse.redirect` adds its own body and resolves the URL. |
| api.09 | a check (feature switch, team access) before the method switch | run the check for every method, then switch (`anyMethod`) | An unsupported method then still answers the check's error first, as before. |
| api.10 | a module-scope client that throws without a key (`new Stripe('')`) | create it on first use | `next build` loads every route handler module to read its configuration; the Pages Router never loaded API routes while building (port log entry on the Stripe build failure). |
| api.11 | `res.json(x)`: `Content-Type: application/json; charset=utf-8` | set that header on every JSON answer (`NextResponse.json` sends `application/json` with no parameter); one wrapper for all route handlers, NextAuth's answers and the shared 405 included | Ledger run 50249547268: 201 results differed only in this parameter once the header comparison read it (port log 28). |
| api.12 | no `Vary` on an API route's answer, or `Vary: Accept-Encoding` from compression | nothing the port can do with `next start`: Next.js 15 appends `Vary: rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch` to every App Router response (`base-server.js` `setVaryHeader`), and a route handler's own `Vary` is appended to it, never replacing it (`send-response.js`). Keep the API route in `pages/api` if a cache or client depends on `Vary` | Ledger run 50249547268: 221 results (port log 28). Left open in this pack's proof. |

