---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://v3-migration.vuejs.org/breaking-changes/filters.html
---
# Removed APIs the first application does not use (docs only)

Written from the migration guide and the migration build's list of compat ids; **no proved application uses them yet**
(`proof/PREREG.md`, "Not exercised"). A second application with filters, `Vue.set` or functional components confirms or corrects
these rows.

| id | Vue 2 | Vue 3 | Why |
|---|---|---|---|
| removed.01 | `{{ price \| currency }}`, `Vue.filter('currency', fn)` | a method or computed (`{{ currency(price) }}`); a global filter becomes an imported function or `app.config.globalProperties.$filters.currency` | Filters were removed (`FILTERS` in the migration build); the template fails to compile. Keep the filter's output byte for byte: spacing, rounding, symbols. |
| removed.02 | `Vue.set(obj, key, v)`, `this.$set`, `Vue.delete`, `this.$delete` | plain assignment and `delete obj[key]` | Vue 3's proxies track new keys (`GLOBAL_SET`, `INSTANCE_SET`). Where the original set a key that was not there, the port gets the same render without the call. |
| removed.03 | `<template functional>`, `{ functional: true, render (h, ctx) }` | a normal component, or a plain function `(props, { slots, attrs, emit }) => h(...)` | The `functional` attribute and option were removed; Vue 3 renders stateful components as fast. `ctx.parent`, `ctx.listeners` and `ctx.data` are gone. |
| removed.04 | `Vue.config.keyCodes = { f1: 112 }`, `@keyup.112` | key names (`@keyup.f1`) | Numeric key modifiers and custom key codes were removed (`CONFIG_KEY_CODES`). |

Upstream: https://v3-migration.vuejs.org/breaking-changes/filters.html,
https://v3-migration.vuejs.org/breaking-changes/functional-components.html, https://v3-migration.vuejs.org/migration-build.html
(compat ids `FILTERS`, `GLOBAL_SET`, `INSTANCE_SET`, `CONFIG_KEY_CODES`).
