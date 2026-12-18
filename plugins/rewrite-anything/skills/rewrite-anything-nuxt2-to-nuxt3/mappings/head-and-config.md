---
when: phase=scaffold|port|fix, mode=web
level: should
check: review
evidence: https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/4.meta.md
---
# Head, configuration and modules

From the migration guide ("Meta Tags", "Configuration") and the pinned `nuxt.config.js`.

| id | Nuxt 2 | Nuxt 3 | Why |
|---|---|---|---|
| head.01 | `head: { titleTemplate, meta, link }` in `nuxt.config.js` | `app.head` in `nuxt.config.ts` or `useHead` in `app.vue` | The guide: objects no longer have a `hid` key for deduplication. |
| head.02 | `head()` in a page or layout reading `this` | `useHead(() => ({ ... }))` with computed values | |
| head.03 | `process.server ? this.$ssrContext.req.headers.host : window.location.host` | `useRequestURL().host` | One composable on both sides. |
| config.01 | `@nuxtjs/axios`, `@nuxtjs/pwa` in `buildModules` | no Nuxt 3 version: `$fetch`; the PWA by another module or by hand | Read each module's own page before choosing; the old modules fail to load. |
| config.02 | `loading: { color }` | `<NuxtLoadingIndicator color="...">` in `app.vue` | The bar's markup differs; it is only visible while a page loads. |
| config.03 | `render` (`http2.push`, `static.maxAge`) | remove (`routeRules` for headers) | The guide: "Remove the `render` key". |
