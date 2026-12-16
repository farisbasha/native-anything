# Mappings and their evidence

Every mapping in this pack must point at evidence: a run, a sample port, or an upstream doc. A mapping without evidence is a
guess and does not belong here. The sample port is [examples/conduit/react-conduit](../examples/conduit/react-conduit): the
RealWorld "Conduit" app (Vue 3, vue-router 5, Pinia, 11 routes) ported to React 19 with react-router 7 and Zustand, checked with
`rwa web compare` against the original. Numbers and limits: [proof/README.md](../proof/README.md).

| Mapping | What it covers | Evidence |
|---|---|---|
| [components-and-templates.md](components-and-templates.md) | SFC to component, `v-if`/`v-for`/`v-model`/`v-bind`/`v-html`, events, slots, directives, `Suspense` | Sample port: [components](../examples/conduit/react-conduit/src/components), [pages](../examples/conduit/react-conduit/src/pages); the compare runs in [proof](../proof/README.md) |
| [reactivity.md](reactivity.md) | `ref`, `reactive`, `computed`, `watch`, lifecycle, composables to hooks | Sample port: [hooks](../examples/conduit/react-conduit/src/hooks) (`useArticles`, `useProfile`), [Settings.tsx](../examples/conduit/react-conduit/src/pages/Settings.tsx); upstream: https://react.dev/learn/you-might-not-need-an-effect |
| [state-and-routing.md](state-and-routing.md) | Pinia to Zustand (Redux Toolkit), vue-router to react-router, guards, hash history | Sample port: [user.ts](../examples/conduit/react-conduit/src/store/user.ts), [App.tsx](../examples/conduit/react-conduit/src/App.tsx), [AppLink.tsx](../examples/conduit/react-conduit/src/components/AppLink.tsx) |
| [styles-and-transitions.md](styles-and-transitions.md) | Global CSS, `<style scoped>` to CSS modules, `:deep`, `v-bind()` in CSS, `<Transition>` | Sample port: [Article.module.css](../examples/conduit/react-conduit/src/pages/Article.module.css), pixel runs in [proof](../proof/README.md) |
| [what-the-check-sees.md](what-the-check-sees.md) | Which Vue habits show up in the element tree and the pixels (accessible names, whitespace, loading states) | Findings recorded while porting the sample, see [proof](../proof/README.md) |
