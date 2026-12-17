---
when: phase=port|fix, mode=web, area=data|state|auth
level: should
check: review
evidence: https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/src/context/AuthContext.jsx
---
# Data, state and the server/browser line

Every page of a Vite SPA runs in the browser only. In Next.js the same component is rendered twice (on the server, at build time
in an export, then in the browser), so each rule below is about code that assumed one of the two.

| id | Vite SPA | Next.js | Why |
|---|---|---|---|
| state.01 | `useEffect` fetch, a loading line, then the data | Keep it as a **client** component with the same loading markup | The first HTML is the loading state, as in the SPA's first paint. The element tree and the pixels are compared after the page settled, so this is safe. Fetch on the server only when state.02 allows it. |
| state.02 | The same fetch, data that is the same for everyone | With `next start`: an `async` server component with `fetch(url, { cache: "no-store" })`, no effect, no loading state; it runs at every request. In a static export: keep `state.01` | **calibrated** (`examples/tennis-shop`, `next start`). Build without the API running: a fetch at build time then fails the build, so a passing build shows that nothing was frozen. The settled page cannot tell a server fetch from a browser fetch; the page without JavaScript can (seeded defect `loader-in-the-browser`, caught only by that check). Upstream: https://nextjs.org/docs/app/getting-started/fetching-data |
| state.03 | Hooks, context, event handlers, browser APIs | `"use client"` at the first file of the subtree (the view, the provider), nowhere below it | A client file's imports are client too. The layouts and pages stay server files and import only those boundaries. A component with neither hooks nor handlers (the sample's `Footer`) stays a server component. |
| state.04 | `const saved = JSON.parse(localStorage.getItem("user"))` at module level, used as the initial state | The first render is signed out on both sides; a mount effect reads `localStorage` and sets `ready`; consumers wait for `ready` | The server has no `localStorage`: the module-level read crashes the build, and an initial state read at first render gives a hydration mismatch. Anything that starts from the session (a form's initial values, a redirect guard, a fetch with the token) runs or mounts after `ready`. |
| state.05 | A context provider around the router | A client provider in the root layout around `{children}` | The pages inside it can still be server files. |
| state.06 | Relative URLs (`api/user`) and `server.proxy` in `vite.config` | One absolute API host in an env var (`NEXT_PUBLIC_API_HOST`) set on the HTTP client | A static export has no proxy, and `rewrites()` do not exist in it. A relative URL also resolves against the page URL, which is now `/article/x`, not `/`. |
| state.07 | `import.meta.env.VITE_X` | `process.env.NEXT_PUBLIC_X`; for the page server also a plain name (`API_HOST`) read at request time | Only names with the prefix reach the browser, and they are inlined at build time. Server code reads any variable when the page is requested, so the server's API address can differ from the browser's (`examples/tennis-shop`: `VITE_BACKEND_URL`). `import.meta.env.MODE` / `DEV` become `process.env.NODE_ENV`. |
| state.08 | Router state passed to the next page | A new fetch, or a client store | See routing.08. |
| state.09 | `window`, `document`, `navigator` while rendering | Inside effects and handlers only | They do not exist on the server. |
| state.10 | `reportWebVitals` (CRA leftover) | Delete it; `useReportWebVitals` exists if needed | The sample calls it with no callback: it does nothing. |
