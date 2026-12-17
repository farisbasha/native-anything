# Mappings and their evidence

Written before the port of the first application, from the Vue 3, Vue Router 4 and Pinia migration guides and the pinned source of
[examples/beauty-boilerplate](../examples/beauty-boilerplate/). The port of that application confirms or corrects them; each
correction is logged in [proof/PORT-LOG.md](../proof/PORT-LOG.md).

| Mapping | What it covers | Evidence |
|---|---|---|
| [app-and-plugins.md](app-and-plugins.md) | `createApp`, global API, `globalProperties`, event bus, global mixins, env variables | Upstream: https://v3-migration.vuejs.org/breaking-changes/global-api.html, https://v3-migration.vuejs.org/breaking-changes/events-api.html; sample: [main.js](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/main.js) |
| [components.md](components.md) | component `v-model`, `model` option, `.sync`, `$listeners` and `$attrs`, `emits`, slots, render functions, lifecycle names, transitions, mixins, dynamic components | Upstream: https://v3-migration.vuejs.org/breaking-changes/v-model.html, https://v3-migration.vuejs.org/breaking-changes/listeners-removed.html, https://v3-migration.vuejs.org/breaking-changes/attrs-includes-class-style.html, https://v3-migration.vuejs.org/breaking-changes/slots-unification.html, https://v3-migration.vuejs.org/breaking-changes/transition.html; sample: [UiInputText.vue](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/components/UiInputText.vue) |
| [router-and-store.md](router-and-store.md) | Vue Router 3 to 4 (history, catch-all, active class, `exact`, guards, transitions), Vuex modules to Pinia stores | Upstream: https://router.vuejs.org/guide/migration/, https://pinia.vuejs.org/cookbook/migration-vuex.html; sample: [router/](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/router), [store/](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/store) |
| [build.md](build.md) | Vue CLI 4 and webpack 4 to Vite, node-sass to Sass, aliases, `index.html` | Upstream: https://vite.dev/config/shared-options, https://vite.dev/guide/; sample: [vue.config.js](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/vue.config.js) |
