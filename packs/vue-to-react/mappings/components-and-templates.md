# Components and templates

How a Vue 3 single-file component becomes a React component. Measured on Vue 3.5 against React 19.1, both rendered by the same
headless Chrome. Every row was used in the sample port.

## File and component shape

| Vue | React | Why |
|---|---|---|
| `Foo.vue` with `<template>`, `<script setup>`, `<style>` | `Foo.tsx` (function component) plus `Foo.module.css` when the SFC has a scoped style | One file per concern; the template becomes the returned JSX. |
| `defineProps<Props>()`, `withDefaults` | A `Props` interface and destructured parameters with defaults | Props are read-only in both. |
| `defineEmits<{ (e: 'update', a: Article): void }>()` and `@update="..."` | A callback prop: `onUpdate: (a: Article) => void` | Events are function props in React. Name them `on<Event>`. |
| `v-bind="$attrs"` (attribute fallthrough) | Spread the props you want to forward (`<ArticlesListNavigation {...feeds} />`) | React has no implicit fallthrough. A Vue component that forwards `class` or `aria-*` to its root needs an explicit prop. |
| `defineExpose`, template refs `ref="formRef"` | `useRef` and `ref={formRef}` | `formRef.value?.checkValidity()` becomes `formRef.current?.checkValidity()`. |
| Top-level `await` in `<script setup>` under `<Suspense>` | State plus `useEffect`, and a loading branch in the JSX | React 19 has `use()` and Suspense for data, but an effect keeps the port close to the original and is easy to read. |

## Template directives

| Vue | React | Why |
|---|---|---|
| `v-if` / `v-else-if` / `v-else` | `cond ? a : b`, `cond && a` | Both branches render nothing when false. Use `cond && a` only when `cond` is a boolean (a `0` renders as text). |
| `v-for="x in xs" :key="x.id"` | `xs.map((x) => <Item key={x.id} />)` | Keep the key the original used. For a number range, `Array.from({ length: n }, (_, i) => i + 1)`. |
| `v-model="form.email"` on an input | `value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}` | The input becomes a controlled component. `v-model.trim`, `.number`: do the conversion in the handler. |
| `v-model` on a component | `value` + `onChange` props | Vue 3's `modelValue` / `update:modelValue` pair maps one to one. |
| `:disabled="!form.email"` | `disabled={!form.email}` | Boolean attributes keep their name. |
| `:class="[{ active: isActive }, 'x']"` | `` className={`x${isActive ? ' active' : ''}`} `` | `class` is `className`. A small `clsx`-style join is fine; the sample uses template strings to stay dependency free. |
| `:style="{ margin: 0 }"` | `style={{ margin: 0 }}` | Numbers become `px` for most properties, as in Vue. |
| `v-html="html"` | `dangerouslySetInnerHTML={{ __html: html }}` | Sanitise the HTML exactly as the original did. The sample keeps `insane` and `marked` unchanged. |
| `v-show="x"` | `style={{ display: x ? undefined : 'none' }}` | The element stays mounted in both. |
| `{{ text }}` | `{text}` | Both escape. Whitespace differs, see [what-the-check-sees.md](what-the-check-sees.md). |
| `@click.prevent`, `@submit.prevent` | `onClick={(e) => { e.preventDefault(); ... }}` | Modifiers have no React form; call the method. `.stop` is `e.stopPropagation()`. |
| `@keypress.enter` | `onKeyDown={(e) => e.key === 'Enter' && ...}` | React deprecates `keypress`; `keydown` fires for the same Enter press. |
| `<component :is="x">` | `const X = x; <X />` | The variable must start with a capital letter. |
| `<RouterLink :to="...">` | `<NavLink to="...">` or `<Link>` | See [state-and-routing.md](state-and-routing.md). |

## Slots

| Vue | React | Why |
|---|---|---|
| Default `<slot />` | `{children}` | `children` is just a prop. |
| Named `<slot name="header" />` and `<template #header>` | A prop that takes JSX: `header={<Header />}` | Several named regions are several props. |
| Scoped slot `<slot :item="item" />` and `#default="{ item }"` | A render prop: `renderItem={(item) => <Row item={item} />}` | The slot's props become the function's arguments. |
| `<Suspense>` with `#fallback` | Loading state in the component, or React `<Suspense fallback={...}>` with `use()` | The sample uses state: the same texts ("Articles are downloading...") appear while loading. |
| `<Teleport to="body">` | `createPortal(children, document.body)` | Same idea, same target. |
| `<KeepAlive>` | No equivalent. Hoist the state, or render hidden with `style={{ display: 'none' }}` | Decide per case; say which in your report. |

## Custom directives and plugins

| Vue | React | Why |
|---|---|---|
| `app.directive('focus', { mounted(el) { el.focus() } })` | A ref callback or a small hook (`useFocus`) | A directive is an effect on one element. |
| `app.use(plugin)` | A provider component, or a plain module import | Plugins that only registered global components become ordinary imports. |
| `app.component('AppLink', AppLink)` (global registration, the sample's `plugins/global-components.ts`) | `import AppLink from './AppLink'` | React has no global components; import where used. |
| `provide` / `inject` | Context: `createContext`, `<Ctx.Provider>`, `useContext` | Same tree-scoped lookup. |
