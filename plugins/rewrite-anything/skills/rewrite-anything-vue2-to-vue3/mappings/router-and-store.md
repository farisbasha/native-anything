---
when: phase=port|fix, mode=web
level: must
check: review
evidence: https://router.vuejs.org/guide/migration/
---
# Vue Router 3 to 4, Vuex to Pinia

| id | Vue 2 | Vue 3 | Why |
|---|---|---|---|
| router.01 | `new Router({ mode: 'history', routes })` | `createRouter({ history: createWebHistory(), routes })` | `mode` is gone; without `history` the router throws. |
| router.02 | `{ path: '*', component: NotFound }` | `{ path: '/:pathMatch(.*)*', component: NotFound }` | Vue Router 4 rejects `*`; an unknown address then renders nothing. |
| router.03 | `linkActiveClass: 'is-active'` | the same option on `createRouter` | Easy to lose in the rewrite; every active-link style depends on it. |
| router.04 | `<router-link exact>` | Vue Router 4 has no `exact`: it marks a link active when its own route record is matched (itself or a child), not by path prefix | Dropping `exact` keeps `/` inactive on `/news`, but the exact match now ignores the query (router.11); keep the original's meaning with a link component when queries or hashes occur. |
| router.05 | `beforeEach((to, from, next) => ...)` with `next()`, `next({ name })` | return `true`/`undefined`, or the location to go to | `next` still works, but a guard that never calls it hangs the navigation; returning values cannot forget. |
| router.06 | a guard that awaits and swallows an error without calling `next` | the same outcome on purpose: return `false` or a location | In Vue Router 3 the navigation silently stops; reproduce what the original does on that path. |
| router.07 | `props: route => ({...})` | the same function | Unchanged, but query values are strings in both: keep the original's parsing. |
| router.08 | `<transition><router-view/></transition>` | `<router-view v-slot="{ Component }"><transition><component :is="Component"/></transition></router-view>` | Vue Router 4 warns about the old form, and the transition does not run. |
| router.09 | `router.push(x).catch(() => {})` | `await router.push(x)` (navigation failures are resolved values, not rejections) | The catch is harmless but hides nothing anymore. |
| router.10 | `this.$router.push('profile')` (a relative path) | `router.push({ name: 'profile' })` or `'/profile'` | Vue Router 4.6 resolves it against the current path without a warning: from `/login` it reaches `/profile`, from `/a/b` it would not. Push by name. |
| router.11 | `<router-link>` exact-active and `aria-current="page"` on `/news?limit=20` for a link to `/news`: no (Vue Router 3 compares path, query and hash) | Vue Router 4 says yes (records and params only); where the original's links meet a query or a hash, render links through `useLink` with Vue Router 3's comparison (`AppLink.vue` in the example) | The checks read `aria-current`: the News link became "current" in the port only. |
| store.01 | a namespaced Vuex module (`state`, `mutations`, `actions`, `getters`) | one Pinia store per module (`defineStore('toast', ...)`), mutations become actions or direct writes | Pinia has no mutations; keep the mutation names as action names so call sites map one to one. |
| store.02 | `commit('toast/NEW', x)`, `dispatch('user/getCurrent')` | `useToastStore().NEW(x)`, `await useUserStore().getCurrent()` | Keep the `await` where the original awaited the dispatch; the order of renders depends on it. |
| store.03 | `commit('toast/NEW', x, { root: true })` inside another module | call the other store inside the action (`useToastStore().NEW(x)`) | |
| store.04 | the store imported by plain modules (services, guards) | `useXStore(pinia)` with the pinia instance, or call it inside the function after `app.use(pinia)` | A store used at module top level runs before Pinia is installed and throws. |
| store.05 | `new Vuex.Store({ strict: true })` in development | nothing; Pinia has no strict mode | Drop it, and say so in the mapping. |
| store.06 | a mutation that reads the clock or random numbers (`id: new Date().getTime()`) | the same expression, at the same moment | Two items made under a frozen clock get the same id in both apps; keep the original's keys. |

Upstream: https://router.vuejs.org/guide/migration/, https://pinia.vuejs.org/cookbook/migration-vuex.html.
Sample: [router/](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/router), [store/](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/store), [services/auth.service.js](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/services/auth.service.js).
