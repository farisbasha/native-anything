# Mappings and their evidence

Written before the port of the first application, from the official Next.js guide
[How to migrate from Pages to the App Router](https://nextjs.org/docs/app/guides/migrating/app-router-migration) (read 18 December 2026) and the pinned source of
[boxyhq/saas-starter-kit](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c). Rows marked **docs** are upstream statements not yet confirmed by a proof; the port of the
first application confirms or corrects them, and each correction is logged in [proof/PORT-LOG.md](../proof/PORT-LOG.md).

| Mapping | What it covers | Evidence |
|---|---|---|
| [pages-and-layouts.md](pages-and-layouts.md) | `_app`, `_document`, `getLayout`, `next/head`, `404`, pages as server components, providers | Upstream: https://nextjs.org/docs/app/guides/migrating/app-router-migration (Step 2, Step 3, Step 4); sample: [pages/_app.tsx](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/pages/_app.tsx), [pages/_document.tsx](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/pages/_document.tsx) |
| [data-fetching.md](data-fetching.md) | `getServerSideProps`, `getStaticProps`, `req`/`query` in them, `redirect` and `notFound` results | Upstream: https://nextjs.org/docs/app/guides/migrating/app-router-migration (Step 6); sample: [pages/teams/[slug]/audit-logs.tsx](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/pages/teams/%5Bslug%5D/audit-logs.tsx) |
| [navigation.md](navigation.md) | `next/router` to `next/navigation`: `query`, `isReady`, `asPath`, `locale`, `push` | Upstream: https://nextjs.org/docs/app/guides/migrating/app-router-migration (Step 5); sample: [hooks/useTeam.ts](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/hooks/useTeam.ts) |
| [api-routes.md](api-routes.md) | `pages/api` handlers to route handlers: methods, query, body parser, errors, redirects, build-time loading | Upstream: https://nextjs.org/docs/app/guides/migrating/app-router-migration (API Routes); sample: [pages/api/teams/[slug]/members.ts](https://github.com/boxyhq/saas-starter-kit/blob/abc9b686823cbfb4973c79bc36fea37a3244be6c/pages/api/teams/%5Bslug%5D/members.ts) |
| [i18n.md](i18n.md) | next-i18next and the `i18n` key to i18next with a provider, the locale prefix in middleware, translated metadata | Port: [lib/i18n.ts](../../../examples/api-nextjs-pages-to-app-router/port/lib/i18n.ts), [middleware.ts](../../../examples/api-nextjs-pages-to-app-router/port/middleware.ts); the original run in [proof/PORT-LOG.md](../proof/PORT-LOG.md) |
| [auth-and-deps.md](auth-and-deps.md) | NextAuth 4 under route handlers (all methods, the refreshed session cookie, the CSRF token), React 19 and libraries built for React 18 | Port: [lib/session.ts](../../../examples/api-nextjs-pages-to-app-router/port/lib/session.ts), [react18-jsx-runtime-loader.js](../../../examples/api-nextjs-pages-to-app-router/port/react18-jsx-runtime-loader.js), [package.json](../../../examples/api-nextjs-pages-to-app-router/port/package.json) |

