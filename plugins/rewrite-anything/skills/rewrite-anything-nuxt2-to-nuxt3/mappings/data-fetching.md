---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/7.component-options.md
---
# Data loading: `asyncData`, `fetch()` and the store

From the Nuxt 3 migration guide ("Component Options", "`asyncData` and `fetch`") and `useAsyncData`'s API page, applied to the
pinned original. The port of the first application confirms or corrects each row (port log).

| id | Nuxt 2 | Nuxt 3 | Why |
|---|---|---|---|
| data.01 | `fetch()` hook (2.12+, no argument) that dispatches a store action | `await useAsyncData(key, () => store.action(...))` in `<script setup>` | The guide: "`useAsyncData` replaces both hooks"; `useFetch` is only a wrapper for one endpoint. |
| data.02 | legacy `fetch(context)` (one argument) that calls `redirect` | route middleware in `definePageMeta` or `navigateTo` in `<script setup>` | The one-argument form is the old `fetch`; it runs before the page exists, on the server and on client navigation. |
| data.03 | data loaded on the server and reused in the browser without a second request | keep `server: true` (the default) | With `server: false` the server sends the page without the data; only the check without JavaScript sees it. |
| data.04 | `lazy()` commits an optimistic value first and loads in the background on client navigation (`process.client`) | the same split: await on the server, start without awaiting in the browser | `useAsyncData` with `lazy: false` blocks client navigation (the docs: "uses `<Suspense>` to block the loading of the route"); the original shows the page at once with a spinner. |
| data.05 | `watch: { feed: '$fetch' }` | `watch` the route value and call the same loader (or `useAsyncData(..., { watch: [...] })`) | Nuxt 3 reuses the page component when only a parameter changes, as Nuxt 2 did with `nuxt-child-key`. |
| data.06 | `this.$axios.$get('/x')` with `axios.baseURL` (server) and `browserBaseURL` (browser) | `$fetch('/api/...')` | On the server `$fetch` calls Nitro routes directly; the original went over HTTP to its own port. |
| data.07 | axios `CancelToken` to drop a superseded request | an `AbortController` per request (`signal`) | ofetch has no cancel token; the original's cancel message is only logged. |
