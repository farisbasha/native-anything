# Reactivity, lifecycle and composables

Vue tracks reads and re-runs what depends on them. React re-runs the whole component function when state changes. Port the
intent, not the mechanism. Measured on Vue 3.5 and React 19.1 (sample: the Conduit port).

| Vue | React | Why |
|---|---|---|
| `const x = ref(0)`; `x.value++` | `const [x, setX] = useState(0)`; `setX(x + 1)` | There is no `.value`; state is a snapshot per render. Use `setX((v) => v + 1)` when the new value depends on the old one. |
| `const form = reactive({ email: '' })`; `form.email = 'a'` | `const [form, setForm] = useState({ email: '' })`; `setForm({ ...form, email: 'a' })` | React state is replaced, never mutated. `useReducer` fits forms with many fields. |
| `computed(() => a.value + b.value)` | A plain expression in the render body; `useMemo` only when it is expensive | The sample's `displayEditButton`, `isButtonDisabled` and `show` maps are plain consts. |
| `watch(source, cb)` | `useEffect(() => { cb() }, [source])` | A watcher on route params becomes an effect on those values, or better, a value derived in render. |
| `watch(source, cb, { immediate: true })` | The same `useEffect` (effects run after the first render) | `useProfile` in the sample. |
| `watchEffect(() => ...)` | `useEffect` with the dependencies written out | The dependency list is explicit; the lint rule `react-hooks/exhaustive-deps` finds the ones you forgot. |
| `onMounted(fn)` | `useEffect(fn, [])` | Strict Mode runs a mount effect twice in development; effects must be safe to repeat. |
| `onUnmounted(fn)` | The cleanup function returned from `useEffect` | Subscriptions and timers go here. The sample's `useProfile` ignores a response that arrives after unmount with a `live` flag. |
| `onUpdated`, `onBeforeUpdate` | Usually a smell; `useEffect` with dependencies, or `useLayoutEffect` for DOM reads | Ask what the hook was for. |
| `nextTick()` | `await` a state update with `flushSync`, or read the DOM in `useLayoutEffect` | Rarely needed. |
| `toRefs(props)`, `storeToRefs(store)` | Read the prop or call the store selector | Props and selectors are already plain values. |
| Composable `useX()` returning refs and functions | A custom hook `useX()` returning values and functions | The sample ports `use-articles`, `use-favorite-article`, `use-follow-profile`, `use-profile` and `use-tags` one to one, under `hooks/`. |
| `useAsync(fn)` returning `{ active, run }` | A hook with `useState(false)` and a `run` wrapper | `useCallback` around `run` so effects that call it stay stable. |
| `defineModel`, `v-model` with `computed` get/set | A controlled `value`/`onChange` pair | Derived values are computed during render. |
| `shallowRef`, `markRaw` | `useRef` for values that must not cause a render | Mutable ref objects do not trigger re-render. |

## Effects that fetch

A Vue composable that does `await fetchX()` in `<script setup>` becomes an effect. Three rules held in the sample:

1. Reset state at the start (`setArticles([])`), as the original does, so the loading branch shows.
2. Guard late responses (`let live = true; return () => { live = false }`) when the effect depends on a route param.
3. Reset to page 1 when the feed changes, and refetch when the page changes. Vue used two watchers; the port uses one
   effect over `[meta, page]` (see `hooks/useArticles.ts`).
