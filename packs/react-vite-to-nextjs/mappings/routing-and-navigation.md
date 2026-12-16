---
when: phase=port|fix, mode=web, area=navigation|routing
level: should
check: review
evidence: https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/src/main.jsx
---
# Routing and navigation

React Router's route tree becomes folders under `src/app/`. Checked on the Conduit port ([proof](../proof/README.md)): 8 route patterns
(home, login, register, settings, editor, editor/:slug, article/:slug, profile/:username with a child) and a route outside the page shell.

| id | React Router in a Vite app | Next.js App Router | Why |
|---|---|---|---|
| routing.01 | `<Route path="login" element={<Login />} />` | `app/login/page.jsx` that renders the view | Keep the old component as a **view** in `src/views/` and make the page a thin file: a page that needs hooks must be a client component and then cannot export `generateStaticParams` or `metadata`. |
| routing.02 | `<Route element={<App />}>` (a layout route with no path) | A route group: `app/(shell)/layout.jsx` | The group name is not part of the URL. Pages that sat outside that element (the sample's `*` route) stay outside the group. |
| routing.03 | `<Route path="*" element={<NotFound />} />` | `app/not-found.jsx` | An export writes it as `404.html`. A host must serve that file with status 404 for unknown paths. |
| routing.04 | `<Outlet />` inside a layout element | `{children}` in `layout.jsx`; the child routes become `page.jsx` files | A layout route whose only child is the index route (the sample's `/`) needs no layout: render the child inside the view. |
| routing.05 | `path=":slug"`, `useParams()` | `[slug]` folder, `useParams()` from `next/navigation` in a client view | The values are strings, as before. Next may leave special characters percent-encoded: `decodeURIComponent` them if the data needs the raw text (not exercised: the sample's slugs are plain). |
| routing.06 | A dynamic route in a static export | `export const generateStaticParams` that lists every value, read from the API at build time | **calibrated** (Next 16.5.2). An export contains only the pages listed: a slug created after the build is a 404. Build the same code without `output: 'export'` (`next start`) to render new slugs on demand. |
| routing.07 | `HashRouter`, addresses like `/#/article/x` | Path routing, plus a redirect for old addresses: a script in the root layout's `<head>` (`location.replace(location.hash.slice(1))`) and a `hashchange` listener in a client component | A server never sees the hash, so every `/#/x` opens the home page. The script runs before React starts. A hash set while the app is open has no reload, so a client component calls `router.replace`. |
| routing.08 | `<Link to="/x" state={obj}>` and `useLocation().state` | `<Link href="/x">` and a fetch in the destination | Next.js has no navigation state. Fetch again (the sample did so on a direct load anyway), or keep the object in a client store. |
| routing.09 | `<NavLink end>` | A small client `NavLink` over `next/link`: `usePathname()`, and `aria-current="page"` when active | `NavLink` sets `aria-current`; `next/link` does not. The element tree carries it. |
| routing.10 | Relative `to=""` and `to="favorites"` in a nested route | An absolute `href` built from `useParams()` | Next resolves a relative href against the URL like an `<a>`, not against the route. |
| routing.11 | `useNavigate()`: `navigate(p)`, `navigate(p, { replace: true })` | `const router = useRouter()`: `router.push(p)`, `router.replace(p)` | `useRouter` comes from `next/navigation`, never `next/router`. |
| routing.12 | A guard that redirects in an effect (`if (!isAuth) navigate("/")`) | The same effect with `router.replace`, after the session is read (`state.04`) | Without that wait a signed-in user is redirected on every direct load. |
| routing.13 | `useSearchParams()` (not in the sample) | The hook from `next/navigation`, inside a `<Suspense>` boundary | Not exercised. Upstream: https://nextjs.org/docs/app/api-reference/functions/use-search-params |
| routing.14 | `BrowserRouter` / `createBrowserRouter` (path addresses) | The same paths as folders; no redirect | **Not exercised:** the sample is hash-routed. Keep every path exactly: a trailing slash (`trailingSlash: true` writes `login/index.html`) and letter case are part of the address. |
| routing.15 | Data router `loader` (`createBrowserRouter`, `useLoaderData`) | An `async` server page that fetches and passes props to the view, or the loader's `fetch` in a client effect with the same loading UI | **Not exercised:** the sample has no loaders. The server page only fits data that may be frozen at build time (state.02); otherwise keep the fetch in the browser. |
