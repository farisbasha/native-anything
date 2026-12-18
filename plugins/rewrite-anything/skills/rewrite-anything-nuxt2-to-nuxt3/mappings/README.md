# Mappings and their evidence

Written before the port of the first application, from the Nuxt 3 migration guide (nuxt/nuxt `docs/7.migration` at v3.21.11)
and the pinned source of [Nuxt Hacker News](https://github.com/nuxt/hackernews/tree/8b4413eb4388c3e0ac31cd53aa339084b604a9bd).
The port confirms or corrects them; each correction is logged in [proof/PORT-LOG.md](../proof/PORT-LOG.md).

| Mapping | What it covers | Evidence |
|---|---|---|
| [data-fetching.md](data-fetching.md) | `fetch()` and `asyncData` to `useAsyncData`, lazy loading, watches, axios to `$fetch` | Upstream: https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/7.component-options.md, https://github.com/nuxt/nuxt/blob/v3.21.11/docs/4.api/2.composables/use-async-data.md; sample: [store/index.js](https://github.com/nuxt/hackernews/blob/8b4413eb4388c3e0ac31cd53aa339084b604a9bd/store/index.js) |
| [pages-and-routing.md](pages-and-routing.md) | file routes, `validate`, layouts, the error page, links and their classes | Upstream: https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/6.pages-and-layouts.md; sample: [pages/](https://github.com/nuxt/hackernews/blob/8b4413eb4388c3e0ac31cd53aa339084b604a9bd/pages) |
| [plugins-and-store.md](plugins-and-store.md) | plugins, filters, global mixins, Vuex to Pinia | Upstream: https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/5.plugins-and-middleware.md; sample: [plugins/](https://github.com/nuxt/hackernews/blob/8b4413eb4388c3e0ac31cd53aa339084b604a9bd/plugins) |
| [server-routes.md](server-routes.md) | `serverMiddleware` and h3 0.2 to Nitro routes, errors, headers | Upstream: https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/11.server.md, https://github.com/nuxt/nuxt/blob/v3.21.11/docs/2.directory-structure/1.server.md; sample: [server/api/hn/index.ts](https://github.com/nuxt/hackernews/blob/8b4413eb4388c3e0ac31cd53aa339084b604a9bd/server/api/hn/index.ts) |
| [head-and-config.md](head-and-config.md) | head and meta, `nuxt.config`, modules without a Nuxt 3 version | Upstream: https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/4.meta.md, https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/2.configuration.md; sample: [nuxt.config.js](https://github.com/nuxt/hackernews/blob/8b4413eb4388c3e0ac31cd53aa339084b604a9bd/nuxt.config.js) |
| [components-and-build.md](components-and-build.md) | whitespace in templates, recursive components, links in layouts, active links, `validate` while hydrating | The first application's local runs: [proof/PORT-LOG.md](../proof/PORT-LOG.md), entries 6 to 11 |
