---
when: phase=port|fix, mode=api
level: must
check: review
evidence: ../../../examples/api-nextjs-pages-to-app-router/port/lib/session.ts
---
# NextAuth 4 and dependencies under the App Router

From the first application (NextAuth 4.24.13, Next.js 15.5.14, React 19.2); port log entries named in each row.

| id | Pages Router | App Router | Why |
|---|---|---|---|
| auth.01 | `pages/api/auth/[...nextauth].ts`: `NextAuth(req, res, getAuthOptions(req, res))` for every method | `app/api/auth/[...nextauth]/route.ts`: `NextAuth(req, ctx, options)` exported for all seven methods; pass the method and `nextauth` segments the options read | Options that looked at `req.query.nextauth` (database sessions) need them; unexported methods would get the App Router's own 405. Send NextAuth's plain-text errors as bytes: under the Pages Router they had no Content-Type, a string Response gets `text/plain;charset=UTF-8` (hosted run 50207081851, four findings). |
| auth.02 | `getServerSession(req, res, options)` in API routes (it also writes the refreshed session cookie on `res`) | call it with a request built from `next/headers` and a response that collects `Set-Cookie`, and add those headers to the route handler's Response | `getServerSession(options)` alone drops that cookie, so every signed-in answer would lose a `Set-Cookie` the original sent. |
| auth.03 | `getCsrfToken(context)` in `getServerSideProps` | `getCsrfToken({ req: { headers: Object.fromEntries(await headers()) } })` in the server page | Same server-to-server request with the visitor's cookies. |
| deps.01 | React 18 | React 19 with the App Router; add `overrides` so a library that lists `react` as a dependency (`@boxyhq/react-ui`) uses the root copy | npm otherwise nests a second React 18 under it (port log 4). |
| deps.02 | a library whose bundle contains React 18's `jsx-runtime` (`__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentOwner`) | rewire its runtime binding to `react/jsx-runtime` at build (a small webpack loader that fails when its pattern is missing), or replace the library | Under React 19 every page that imported it failed to prerender (`reading 'ReactCurrentOwner'`); `@boxyhq/react-ui` 3.5.3 and 3.6.0 both inline it. Search `node_modules` for that string before the port. |
