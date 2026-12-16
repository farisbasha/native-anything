---
when: phase=port|fix, mode=web, area=state|navigation|routing
level: should
check: review
evidence: packs/vue-to-react/examples/conduit/react-conduit/src/store/user.ts
---
# State stores and routing

Measured on Pinia 3, vue-router 5 (hash history) and React 19, react-router 7, Zustand 5.

## Pinia to Zustand (or Redux Toolkit)

| id | Vue / Pinia | React | Why |
|---|---|---|---|
| state.01 | `defineStore('user', () => { ... })` (setup store) | `create<UserState>((set) => ({ ... }))` (Zustand) | A setup store is state plus actions; a Zustand store is the same object. |
| state.02 | `const user = ref(...)` in the store | A field in the initial state | |
| state.03 | `computed` in the store (`isAuthorized`) | A field kept in step in `set`, or a selector: `useUserStore((s) => !!s.user)` | The sample stores both. A selector is the safer choice for new code. |
| state.04 | Actions (`updateUser`) | Functions in the same object that call `set` | Side effects such as writing `localStorage` stay in the action. |
| state.05 | `storeToRefs(useUserStore())` | `useUserStore((s) => s.user)` (one selector per value) | Selecting a slice avoids re-rendering on unrelated changes. |
| state.06 | Use outside components (`useUserStore()` in a router guard) | `useUserStore.getState()` | Zustand stores are plain objects. |
| state.07 | `store.$patch`, `$subscribe`, plugins | `set`, `subscribe`, middleware (`persist`, `devtools`) | |
| state.08 | Vuex `state` / `mutations` / `actions` / `getters` | Redux Toolkit `createSlice` (`reducers` for mutations, `createAsyncThunk` for actions, selectors for getters) | Pick Redux Toolkit when the project already uses a Redux stack or needs devtools time travel. Otherwise Zustand is closer to Pinia. |
| state.09 | Persisted state (`localStorage` key `user`) | Keep the key and the JSON shape | The port reads sessions written by the original, so a signed-in user stays signed in. |

## vue-router to react-router

| id | Vue | React | Why |
|---|---|---|---|
| routing.01 | `createRouter({ history: createWebHashHistory(), routes })` | `<HashRouter><Routes>...</Routes></HashRouter>` | Keep the history mode: it decides the URLs your flows open (`/#/login`). Use `BrowserRouter` for `createWebHistory()`. |
| routing.02 | Route record `{ path: '/article/:slug', component }` | `<Route path="/article/:slug" element={<Article />} />` | Paths use the same `:param` syntax. |
| routing.03 | Catch-all `/:pathMatch(.*)*` | `path="*"` | |
| routing.04 | `useRoute().params.slug` | `useParams().slug` | Params are strings in both. |
| routing.05 | `useRoute().query`, `route.name` | `useSearchParams()`, `useLocation().pathname` | React Router has no route names; derive from the path (see `hooks/useArticles.ts`) or keep a `name -> path` helper (see `components/AppLink.tsx`). |
| routing.06 | `router.push({ name, params })` | `navigate(path)` from `useNavigate()` | Build the path with the helper. |
| routing.07 | `<RouterLink :to active-class="active">` | `<NavLink to className={({ isActive }) => ...}>` | `NavLink` adds `aria-current="page"` like `RouterLink`. Pass `end` for an exact match: vue-router marks a link active only when its own record matches. |
| routing.08 | `beforeEnter: () => isAuthorized() ? { name: 'global-feed' } : true` | A guard component that returns `<Navigate to="/" replace />`, or a route `loader` that throws `redirect('/')` | Used for `/login` and `/register` in the sample. |
| routing.09 | `router.beforeEach` | A parent layout route with a loader, or a wrapper component | |
| routing.10 | Lazy routes `component: () => import('./Home.vue')` | `lazy: () => import('./Home')` (data router) or `React.lazy` + `<Suspense>` | The sample keeps eager imports; the bundle is small. Add lazy loading when the original had it and bundle size matters. |
| routing.11 | Nested routes with `<RouterView />` | Nested `<Route>` with `<Outlet />` | The sample's three layout pieces (navigation, view, footer) sit around `<Routes>`. |
| routing.12 | `scrollBehavior` | `<ScrollRestoration />` (data router) or a small effect | Not measured. |

## Hash history and the capture

With hash routes a flow that opens `/#/login` after `/#/` changes only the fragment, so the page does not reload. The web
driver handles this (it sets `location.hash` and waits for the router). Start a state with `"start": "/#/login"` to get a
fresh page load.
