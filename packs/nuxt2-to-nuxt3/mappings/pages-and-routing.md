---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/nuxt/nuxt/blob/v3.21.11/docs/7.migration/6.pages-and-layouts.md
---
# Pages, layouts and links

From the migration guide ("Pages and Layouts", "Component Options": `validate`, `key`).

| id | Nuxt 2 | Nuxt 3 | Why |
|---|---|---|---|
| pages.01 | `pages/_feed/_page.vue`, `item/_id.vue` | `pages/[feed]/[[page]].vue` (an optional parameter), `item/[id].vue` | Nuxt 2's last `_page` is optional; `[page]` alone would not match `/news`. |
| pages.02 | `validate({ params })` | `definePageMeta({ validate: (route) => ... })` | The guide: one argument, the route; `false` with no other match is a 404. |
| pages.03 | `<nuxt nuxt-child-key="none" />` in `layouts/default.vue` | `<slot />` in the layout, `<NuxtLayout><NuxtPage /></NuxtLayout>` in `app.vue`; the key with `definePageMeta({ key })` | A fixed key keeps the page component when the route changes, as `nuxt-child-key="none"` did. |
| pages.04 | the built-in error page of `@nuxt/vue-app` (`.nuxt/components/nuxt-error.vue`) | `error.vue` at the root with the same markup and CSS | Nuxt 3's default error page looks different. Copy the markup from the original's built `.nuxt`, not from a capture. |
| pages.05 | `<router-link>` / `<nuxt-link>`, active classes `nuxt-link-active` and `nuxt-link-exact-active` | `<NuxtLink>`; it sets `router-link-active` and `router-link-exact-active` | CSS that names only the Nuxt 2 class stops matching. |
| pages.06 | `this.$router.replace(...)`, `this.$route.params` | `useRouter().replace`, `useRoute().params` (or `navigateTo(..., { replace: true })`) | |
