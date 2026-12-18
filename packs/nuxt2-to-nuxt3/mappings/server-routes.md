---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/11.server.md
---
# `serverMiddleware` to Nitro server routes

From the migration guide ("Server") and the pinned `server/api/` (an h3 0.2 app mounted under `serverMiddleware`).

| id | Nuxt 2 | Nuxt 3 | Why |
|---|---|---|---|
| server.01 | `serverMiddleware: [{ path: '/api/hn', handler: '~/server/api/hn/index.ts' }]` | files under `server/api/hn/`, registered by path | The guide: files in `~~/server/api` "will be automatically registered". |
| server.02 | one h3 app that dispatches with `app.use('/item', ...)` and a fallback handler | one route file per prefix, or a catch-all `[...path].ts` that does the same dispatch | `app.use` matches every method and every path below the prefix; a `.get.ts` file answers only GET. |
| server.03 | `createApp({ onError })` whose handler only logs | the same outcome on error, whatever it is | h3 0.2 calls `onError` instead of sending the error; the original's errors are never answered (`pre-port.06`). |
| server.04 | `res.setHeader('Cache-Control', ...)` in an `app.use` middleware | `setResponseHeader(event, 'Cache-Control', ...)` in the route | Keep the exact value; the pages and the API set different ones in the original. |
| server.05 | `ohmyfetch/node` `$fetch` to the upstream | `$fetch` (ofetch) | The same parsing of JSON answers. |
