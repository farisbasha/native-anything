---
when: phase=port|fix, mode=web, area=state|data
level: should
check: review
evidence: packs/vue-to-react/examples/conduit/react-conduit/src/hooks
---
# Reactivity, lifecycle and composables

Vue tracks reads and re-runs what depends on them. React re-runs the whole component function when state changes. Port the
intent, not the mechanism. Measured on Vue 3.5 and React 19.1 (sample: the Conduit port).

| id | Vue | React | Why |
|---|---|---|---|
| reactivity.01 | `const x = ref(0)`; `x.value++` | `const [x, setX] = useState(0)`; `setX(x + 1)` | There is no `.value`; state is a snapshot per render. Use `setX((v) => v + 1)` when the new value depends on the old one. |
| reactivity.02 | `const form = reactive({ email: '' })`; `form.email = 'a'` | `const [form, setForm] = useState({ email: '' })`; `setForm({ ...form, email: 'a' })` | React state is replaced, never mutated. `useReducer` fits forms with many fields. |
| reactivity.03 | `computed(() => a.value + b.value)` | A plain expression in the render body; `useMemo` only when it is expensive | The sample's `displayEditButton`, `isButtonDisabled` and `show` maps are plain consts. |
| reactivity.04 | `watch(source, cb)` | `useEffect(() => { cb() }, [source])` | A watcher on route params becomes an effect on those values, or better, a value derived in render. |
| reactivity.05 | `watch(source, cb, { immediate: true })` | The same `useEffect` (effects run after the first render) | `useProfile` in the sample. |
| reactivity.06 | `watchEffect(() => ...)` | `useEffect` with the dependencies written out | The dependency list is explicit; the lint rule `react-hooks/exhaustive-deps` finds the ones you forgot. |
| reactivity.07 | `onMounted(fn)` | `useEffect(fn, [])` | Strict Mode runs a mount effect twice in development; effects must be safe to repeat. |
| reactivity.08 | `onUnmounted(fn)` | The cleanup function returned from `useEffect` | Subscriptions and timers go here. The sample's `useProfile` ignores a response that arrives after unmount with a `live` flag. |
| reactivity.09 | `onUpdated`, `onBeforeUpdate` | Usually a smell; `useEffect` with dependencies, or `useLayoutEffect` for DOM reads | Ask what the hook was for. |
| reactivity.10 | `nextTick()` | `await` a state update with `flushSync`, or read the DOM in `useLayoutEffect` | Rarely needed. |
| reactivity.11 | `toRefs(props)`, `storeToRefs(store)` | Read the prop or call the store selector | Props and selectors are already plain values. |
| reactivity.12 | Composable `useX()` returning refs and functions | A custom hook `useX()` returning values and functions | The sample ports `use-articles`, `use-favorite-article`, `use-follow-profile`, `use-profile` and `use-tags` one to one, under `hooks/`. |
| reactivity.13 | `useAsync(fn)` returning `{ active, run }` | A hook with `useState(false)` and a `run` wrapper | `useCallback` around `run` so effects that call it stay stable. |
| reactivity.14 | `defineModel`, `v-model` with `computed` get/set | A controlled `value`/`onChange` pair | Derived values are computed during render. |
| reactivity.15 | `shallowRef`, `markRaw` | `useRef` for values that must not cause a render | Mutable ref objects do not trigger re-render. |

## Effects that fetch

A Vue composable that does `await fetchX()` in `<script setup>` becomes an effect. Three rules held in the sample:

1. Reset state at the start (`setArticles([])`), as the original does, so the loading branch shows.
2. Guard late responses (`let live = true; return () => { live = false }`) when the effect depends on a route param.
3. Reset to page 1 when the feed changes, and refetch when the page changes. Vue used two watchers; the port uses one
   effect over `[meta, page]` (see `hooks/useArticles.ts`).
