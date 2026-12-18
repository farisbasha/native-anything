---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/5.plugins-and-middleware.md
---
# Plugins, filters and the store

From the migration guide ("Plugins and Middleware") and the pinned `plugins/` and `store/` of the original.

| id | Nuxt 2 | Nuxt 3 | Why |
|---|---|---|---|
| plugins.01 | `export default (ctx, inject) => {}`, listed in `nuxt.config` `plugins` | `export default defineNuxtPlugin((nuxtApp) => {})` in `plugins/` (registered by file name) | The guide: "take only one argument (`nuxtApp`)"; remove the config entry. |
| plugins.02 | `Vue.filter('timeAgo', fn)` and `{{ x \| timeAgo }}` | a function in `utils/` (auto-imported) called in the template | Vue 3 has no filters; the pipe is a syntax error. |
| plugins.03 | `Vue.mixin({...})` in a plugin | `nuxtApp.vueApp.mixin({...})` | A global mixin still works in Vue 3; keep it only if the original's behaviour needs it. |
| plugins.04 | `store.registerModule('swr', ...)` from a plugin | a Pinia store defined with `defineStore` and used where the module was read | A store module added at run time becomes its own store. |
| store.01 | `store/index.js` (`state`, `mutations`, `actions`) | `stores/<name>.ts` with `defineStore` and `@pinia/nuxt` | Pinia has no mutations; the action changes the state itself. |
| store.02 | `Vue.set(state.items, id, item)` | `state.items[id] = item` | Vue 3 tracks added keys. |
| store.03 | state shared between server and browser through `window.__NUXT__.state` | `@pinia/nuxt` serialises Pinia into the payload | Without the module the browser starts from an empty store and loads everything again. |
