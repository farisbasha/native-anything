---
when: phase=port|fix, mode=web
level: must
check: review
evidence: https://v3-migration.vuejs.org/breaking-changes/global-api.html
---
# The application instance and global API

Vue 3 has no global `Vue` to configure: everything that was set on `Vue` belongs to one `createApp()` instance.

| id | Vue 2 | Vue 3 | Why |
|---|---|---|---|
| app.01 | `new Vue({ router, store, render: h => h(App) }).$mount('#app')` | `createApp(App).use(pinia).use(router).mount(...)` | The `router` and `store` options are Vue 2 plugin injection and are ignored by Vue 3: `<router-view>` does not resolve and `$store` is undefined (migration build: `GLOBAL_MOUNT`, then a TypeError). Install before `mount`. |
| app.02 | `Vue.use(Plugin)`, `Vue.mixin(m)`, `Vue.component(name, c)`, `Vue.directive(name, d)` | `app.use`, `app.mixin`, `app.component`, `app.directive` on the same instance | Calls on the global no longer exist; a module that imports `Vue` to register something must receive the `app` instead. |
| app.03 | `Vue.prototype.$bus = x` | `app.config.globalProperties.$bus = x`, or `provide`/`inject` | `this.$bus` in templates and Options API keeps working only through `globalProperties`; `<script setup>` reads it through `inject`. |
| app.04 | `new Vue()` as an event bus (`$on`, `$off`, `$once`, `$emit`) | a small emitter module (`mitt` or your own `Map` of handlers) | Instances no longer have `$on`, `$off`, `$once`. Search for the bus's users first: an installed bus nobody listens to can be dropped. |
| app.05 | `Vue.config.productionTip = false` | delete the line | The option was removed; setting it does nothing. |
| app.06 | lifecycle hooks in the root options (`mounted`, `beforeDestroy` on `new Vue({...})`) | move them into the root component (`onMounted`, `onBeforeUnmount` in `App.vue`) | `createApp` takes the root component, not extra options; hooks left in the options object never run. |
| app.07 | a global mixin that adds a computed (`$currentUser`) to every component | a composable (`useCurrentUser()`) imported where used, or `globalProperties` for templates | Global mixins still work but run in every component, including the router's; a composable is explicit and typed. Keep the name the templates use. |
| app.08 | `process.env.NODE_ENV`, `process.env.VUE_APP_*` | `import.meta.env.MODE`, `import.meta.env.VITE_*` | Vite does not define `process` in the browser; the build succeeds and the page throws at load. |
| app.09 | `$mount('#app')` on a placeholder `<div id="app">` while the root component's own root is `<div id="app">` | mount into a detached element, then replace the placeholder with the rendered root (or rename one of the two and move its CSS) | Vue 2 replaced the mount element; Vue 3 renders inside it, so the page gets two nested `#app` under the same rules (`min-height`, flex). |

Sample: [main.js](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/main.js), [plugins/globalEventBus.js](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/plugins/globalEventBus.js), [mixins/index.js](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/mixins/index.js).
