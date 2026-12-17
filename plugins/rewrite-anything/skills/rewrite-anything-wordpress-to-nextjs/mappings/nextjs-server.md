---
when: phase=scaffold|port|fix, mode=app
level: must
check: rwa prove api
evidence: examples/theme-unit-test/port/proxy.ts
---
# WordPress to Next.js: what the Next.js server needs

Traps of Next.js 16 met while answering WordPress's addresses with `next start`.

| id | Situation | Next.js | Why |
|---|---|---|---|
| server.01 | every address ends with a slash, and the one without answers 301 | `trailingSlash: true`, `skipTrailingSlashRedirect: true`, the 301 written by the application | Next's own trailing-slash redirect answers 308 |
| server.02 | rewriting from `proxy.ts` to an internal route | build the target on the origin of `req.url` | a target on another origin (the Host header's `127.0.0.1` against the server's `localhost`) is proxied over the network and can loop |
| server.03 | internal routes | a folder name without a leading underscore (`app/rwa-internal/`), left out of the proxy's matcher | `app/__x/` is a private folder and is not routed |
| server.04 | the theme's 404 page with status 404 | render it as a page, answer it with status 404 from a route handler | `notFound()` beside a dynamic root layout renders Next's error shell; `react-dom/server` is not allowed in a route handler |
| server.05 | a page whose address has percent-encoding | render it on the server | Next stores the generated page under the decoded name and does not find it from the encoded address |
| server.06 | search, `?paged=`, an author without posts: an address with a query string | a dynamic route (`app/rwa-internal/q/`) | a page generated at build time does not see the query string |
