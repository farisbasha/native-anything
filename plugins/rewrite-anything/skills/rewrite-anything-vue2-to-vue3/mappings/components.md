---
when: phase=port|fix, mode=web
level: must
check: review
evidence: https://v3-migration.vuejs.org/breaking-changes/v-model.html
---
# Components: v-model, .sync, listeners, slots, hooks

| id | Vue 2 | Vue 3 | Why |
|---|---|---|---|
| comp.01 | a component with `v-model`: prop `value`, `$emit('input', v)` | prop `modelValue`, `emit('update:modelValue', v)` (`defineModel()` in `<script setup>`) | Vue 3 binds `modelValue`; a child that still emits `input` leaves the parent's value unchanged, without an error. |
| comp.02 | `model: { prop: 'checked', event: 'change' }` | `defineModel()` (or `modelValue` + `update:modelValue`); drop the option | The `model` option is ignored in Vue 3. |
| comp.03 | `:show.sync="x"` and `$emit('update:show', v)` | `v-model:show="x"`; the child's emit stays | `.sync` was removed: a parent that keeps `:show` never hears the update. |
| comp.04 | `v-on="$listeners"`, `{ ...this.$listeners, input: fn }` | listeners are in `$attrs` as `onX`; `v-bind="$attrs"` with `inheritAttrs: false`, or let them fall through to the root | `$listeners` was removed. Spreading `$attrs` on an inner element moves `class` and `style` there too (comp.05). |
| comp.05 | `class` and `style` on a component land on its root even when `$attrs` is bound elsewhere | in Vue 3 `$attrs` holds `class` and `style`; keep the default fall-through unless the original bound `$attrs` to an inner element | A `class` that moves from the root to an inner element changes layout. |
| comp.06 | a component that re-emits a native event it also receives as a listener | declare it in `emits` | An undeclared event name is also added as a native listener on the root, so the handler can run twice. |
| comp.07 | `this.$slots.before` (an array, or undefined) in `v-if` | `$slots.before` is a function; `v-if="$slots.before"` still tests presence | Code that indexes the array (`$slots.default[0]`) throws in Vue 3. |
| comp.08 | `this.$slots.default[0].tag === 'ul'` | `slots.default?.()[0]?.type === 'ul'` | VNodes have `type`, not `tag`, and `$slots.default` is a function: the line throws `TypeError` in `mounted`, even under the migration build. |
| comp.09 | a render function that returns `this.$slots.default[0]` (a wrapper without its own element) | `return slots.default?.()[0]`, and take `$el` from a template ref on the child, or render a real element | In Vue 3 a component's `$el` can be a text or fragment node; use a ref for DOM work. |
| comp.10 | `<div slot="before">` | `<template #before><div>...</div></template>` | The `slot` attribute was removed in Vue 3; the content is dropped into the default slot. |
| comp.11 | `this.$once('hook:destroyed', fn)` | `onUnmounted(fn)` | `$once` was removed (events-api) and `hook:` events were renamed `vue:` (migration build: `INSTANCE_EVENT_HOOKS`): without compat the call throws, so the listener added before it stays. |
| comp.12 | `beforeDestroy`, `destroyed` | `beforeUnmount`, `unmounted` (`onBeforeUnmount`, `onUnmounted`) | The old names are ignored. |
| comp.13 | `<transition-group tag="div">`; `.x-enter`, `.x-leave` classes | the same `tag`; rename to `.x-enter-from`, `.x-leave-from` | Without the rename the enter animation starts from the end state. Captures switch transitions off, so a proof cannot see this. |
| comp.14 | data that a mixin's `methods` compute (`prepareFetchParamsMixin`) | a plain function module or composable, same logic | Mixins still work in Vue 3, but names collide silently; a function keeps the logic and its tests. |
| comp.15 | `<component :is="'done'">` with the icon registered in `components` | import the components and pass the object (`:is="icons[name]"`) in `<script setup>` | In `<script setup>` a string resolves only components registered globally. |
| comp.16 | a prop or attribute bound to `false` that ends up as an attribute (`checked=false` passed through `$attrs`) | bind `null`/`undefined` to remove it, or declare it as a prop | Vue 3 renders `checked="false"` instead of removing it (migration build: `ATTR_FALSE_VALUE`); a non-boolean attribute set to `"false"` still counts as present. |

Upstream: https://v3-migration.vuejs.org/breaking-changes/v-model.html, .../listeners-removed.html, .../attrs-includes-class-style.html,
.../emits-option.html, .../slots-unification.html, .../events-api.html, .../vnode-lifecycle-events.html, .../transition.html.
Sample: [UiInputText.vue](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/components/UiInputText.vue), [UiCheckbox.vue](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/components/UiCheckbox.vue),
[UiOnClickOutside.vue](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/components/UiOnClickOutside.vue), [UiBaseMenuDropdown.vue](https://github.com/zmts/beauty-vuejs-boilerplate/blob/a6f8b7a06e9212b2ff25f52e9c7d75b4d728ec49/src/components/UiBaseMenuDropdown.vue).
