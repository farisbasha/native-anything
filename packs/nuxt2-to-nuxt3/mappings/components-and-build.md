---
when: phase=scaffold|port|fix, mode=web
level: should
check: review
evidence: ../proof/PORT-LOG.md
---
# Templates, components and the build: what changed under the same markup

Found by the first application's local runs (port log, entries 6 to 11). The Vue part of the move is in `packs/vue2-to-vue3`;
these are the rows that showed up in a Nuxt port.

| id | Nuxt 2 | Nuxt 3 | Why |
|---|---|---|---|
| build.01 | vue-loader 15 kept one space for whitespace between two tags | `vue: { compilerOptions: { whitespace: 'preserve' } }` in `nuxt.config.ts` | Vue 3's default `condense` drops whitespace that holds a line break: inline links and labels move by a space (4 px at 15 px type). |
| comp.01 | a recursive component that renders itself by its name, `<comment>` | import the file under another name and render that (`import CommentItem from './Comment.vue'`) | In a Vue 3 template `comment` resolves to Vue's built-in `Comment` node: the children render as `<!---->`, with no error. |
| comp.02 | `<nuxt-link>` in a layout reads the router's current route | read `useRouter().currentRoute` in a layout's links, not `useRoute()` | `useRoute()` in a layout is the route the layout was rendered for: the header kept the old link active after a client navigation. |
| comp.03 | `<a>\n  {{ user }}\n</a>`: Vue 2 kept the spaces around the value | write the space into the expression where the element draws it: ``{{ `${user} ` }}`` | Vue 3 trims whitespace around `{{ }}` at the start and end of an element even with `preserve`; an underline or a background gets one space shorter. |
| pages.07 | Vue Router 3: a link is active when the current path starts with its path | a link component that applies the same test (or an `activeClass` computed from `route.path`) | Vue Router 4 marks it active only for the same route record and params: `/news` is not active on `/news/2`. |
| pages.08 | `validate` false renders the 404 page; the browser takes it over silently | let `validate` pass while hydrating an error the server already set (`import.meta.client && useNuxtApp().isHydrating && useError().value`) | Nuxt 3 runs `validate` again in the browser and logs "[nuxt] error caught during app initialization": the console check fails. |
