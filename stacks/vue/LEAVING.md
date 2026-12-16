---
when: phase=plan|port|fix
evidence: packs/vue-to-react/mappings
---
# Vue: leaving (the original is Vue)

What Vue and vue-router do for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the history mode and base path
- level: must
- check: G10

The history mode decides the URLs every state opens (`/#/login` or `/login`), and `base` prefixes them.
Do: `<HashRouter>` for `createWebHashHistory()`, `<BrowserRouter basename>` for `createWebHistory(base)`
(packs/vue-to-react/mappings/state-and-routing.md).
Don't: switch a hash app to path URLs during the port.

## keep.02 Keep what v-model does on each input
- level: must
- check: G16

`v-model` on a text input updates on every `input` event; `.lazy` waits for `change`; `.trim` and `.number` convert the
value. On a component it is the `modelValue` prop and the `update:modelValue` event.
Do: a controlled `value` and `onChange` that does the same conversion in the handler.
Don't: drop `.trim`, or update a `.lazy` field on every key.

## keep.03 Keep the text nodes Vue builds
- level: must
- check: G16

Vue condenses whitespace between elements to one space and keeps `({{ count }})` as one text node. JSX splits it per
expression and drops whitespace that contains a newline (packs/vue-to-react/mappings/what-the-check-sees.md).
Do: ``{`(${count})`}`` and `{' sign up '}` where the template had them.
Don't: let a gap between an icon and its label disappear.

## keep.04 Keep derived values derived
- level: should
- check: review

A `computed` re-runs when what it reads changes; a `watch` with `immediate: true` also runs on mount. Port computed
values as expressions in render, watchers as effects (packs/vue-to-react/mappings/reactivity.md).

## keep.05 Keep the active link markers
- level: should
- check: review

`RouterLink` adds `router-link-active`, `router-link-exact-active` and `aria-current="page"`; mirror them (`NavLink` with `end`).

## keep.06 Keep scoped styles scoped
- level: should
- check: review

`<style scoped>` hits only elements of that component's own template. Use CSS modules and keep the global stylesheet
byte for byte (packs/vue-to-react/mappings/styles-and-transitions.md).

## keep.07 Keep loose path matching
- level: should
- check: review

vue-router matches `/about/` and `/About` to `/about` unless `strict` or `sensitive` is set. Check which the app has.
