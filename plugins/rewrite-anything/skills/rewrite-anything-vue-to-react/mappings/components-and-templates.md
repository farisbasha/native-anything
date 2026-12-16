---
when: phase=port|fix, mode=web
level: should
check: review
evidence: packs/vue-to-react/examples/conduit/react-conduit/src/components
---
# Components and templates

How a Vue 3 single-file component becomes a React component. Measured on Vue 3.5 against React 19.1, both rendered by the same
headless Chrome. Every row was used in the sample port.

## File and component shape

| id | Vue | React | Why |
|---|---|---|---|
| components.01 | `Foo.vue` with `<template>`, `<script setup>`, `<style>` | `Foo.tsx` (function component) plus `Foo.module.css` when the SFC has a scoped style | One file per concern; the template becomes the returned JSX. |
| components.02 | `defineProps<Props>()`, `withDefaults` | A `Props` interface and destructured parameters with defaults | Props are read-only in both. |
| components.03 | `defineEmits<{ (e: 'update', a: Article): void }>()` and `@update="..."` | A callback prop: `onUpdate: (a: Article) => void` | Events are function props in React. Name them `on<Event>`. |
| components.04 | `v-bind="$attrs"` (attribute fallthrough) | Spread the props you want to forward (`<ArticlesListNavigation {...feeds} />`) | React has no implicit fallthrough. A Vue component that forwards `class` or `aria-*` to its root needs an explicit prop. |
| components.05 | `defineExpose`, template refs `ref="formRef"` | `useRef` and `ref={formRef}` | `formRef.value?.checkValidity()` becomes `formRef.current?.checkValidity()`. |
| components.06 | Top-level `await` in `<script setup>` under `<Suspense>` | State plus `useEffect`, and a loading branch in the JSX | React 19 has `use()` and Suspense for data, but an effect keeps the port close to the original and is easy to read. |

## Template directives

| id | Vue | React | Why |
|---|---|---|---|
| templates.01 | `v-if` / `v-else-if` / `v-else` | `cond ? a : b`, `cond && a` | Both branches render nothing when false. Use `cond && a` only when `cond` is a boolean (a `0` renders as text). |
| templates.02 | `v-for="x in xs" :key="x.id"` | `xs.map((x) => <Item key={x.id} />)` | Keep the key the original used. For a number range, `Array.from({ length: n }, (_, i) => i + 1)`. |
| templates.03 | `v-model="form.email"` on an input | `value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}` | The input becomes a controlled component. `v-model.trim`, `.number`: do the conversion in the handler. |
| templates.04 | `v-model` on a component | `value` + `onChange` props | Vue 3's `modelValue` / `update:modelValue` pair maps one to one. |
| templates.05 | `:disabled="!form.email"` | `disabled={!form.email}` | Boolean attributes keep their name. |
| templates.06 | `:class="[{ active: isActive }, 'x']"` | `` className={`x${isActive ? ' active' : ''}`} `` | `class` is `className`. A small `clsx`-style join is fine; the sample uses template strings to stay dependency free. |
| templates.07 | `:style="{ margin: 0 }"` | `style={{ margin: 0 }}` | Numbers become `px` for most properties, as in Vue. |
| templates.08 | `v-html="html"` | `dangerouslySetInnerHTML={{ __html: html }}` | Sanitise the HTML exactly as the original did. The sample keeps `insane` and `marked` unchanged. |
| templates.09 | `v-show="x"` | `style={{ display: x ? undefined : 'none' }}` | The element stays mounted in both. |
| templates.10 | `{{ text }}` | `{text}` | Both escape. Whitespace differs, see [what-the-check-sees.md](what-the-check-sees.md). |
| templates.11 | `@click.prevent`, `@submit.prevent` | `onClick={(e) => { e.preventDefault(); ... }}` | Modifiers have no React form; call the method. `.stop` is `e.stopPropagation()`. |
| templates.12 | `@keypress.enter` | `onKeyDown={(e) => e.key === 'Enter' && ...}` | React deprecates `keypress`; `keydown` fires for the same Enter press. |
| templates.13 | `<component :is="x">` | `const X = x; <X />` | The variable must start with a capital letter. |
| templates.14 | `<RouterLink :to="...">` | `<NavLink to="...">` or `<Link>` | See [state-and-routing.md](state-and-routing.md). |

## Slots

| id | Vue | React | Why |
|---|---|---|---|
| slots.01 | Default `<slot />` | `{children}` | `children` is just a prop. |
| slots.02 | Named `<slot name="header" />` and `<template #header>` | A prop that takes JSX: `header={<Header />}` | Several named regions are several props. |
| slots.03 | Scoped slot `<slot :item="item" />` and `#default="{ item }"` | A render prop: `renderItem={(item) => <Row item={item} />}` | The slot's props become the function's arguments. |
| slots.04 | `<Suspense>` with `#fallback` | Loading state in the component, or React `<Suspense fallback={...}>` with `use()` | The sample uses state: the same texts ("Articles are downloading...") appear while loading. |
| slots.05 | `<Teleport to="body">` | `createPortal(children, document.body)` | Same idea, same target. |
| slots.06 | `<KeepAlive>` | No equivalent. Hoist the state, or render hidden with `style={{ display: 'none' }}` | Decide per case; say which in your report. |

## Custom directives and plugins

| id | Vue | React | Why |
|---|---|---|---|
| plugins.01 | `app.directive('focus', { mounted(el) { el.focus() } })` | A ref callback or a small hook (`useFocus`) | A directive is an effect on one element. |
| plugins.02 | `app.use(plugin)` | A provider component, or a plain module import | Plugins that only registered global components become ordinary imports. |
| plugins.03 | `app.component('AppLink', AppLink)` (global registration, the sample's `plugins/global-components.ts`) | `import AppLink from './AppLink'` | React has no global components; import where used. |
| plugins.04 | `provide` / `inject` | Context: `createContext`, `<Ctx.Provider>`, `useContext` | Same tree-scoped lookup. |
