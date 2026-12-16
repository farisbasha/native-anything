---
when: phase=scaffold|port|fix
evidence: packs/vue-to-react/examples/conduit/react-conduit
---
# React web: arriving (the port is a React web app)

## setup.01 Use the original's history mode and base
- level: must
- check: G10

Each flow state opens a URL, so the port's URLs must match the original's.
Do: `import { HashRouter, Route, Routes } from 'react-router-dom';` for a `createWebHashHistory()` original
(packs/vue-to-react/examples/conduit/react-conduit/src/App.tsx); `BrowserRouter` with the same `basename` for a path router.
Don't: switch between hash and path URLs in the port.

## setup.02 Give every original route a Route with the same path
- level: must
- check: G10

Write one `<Route>` (or one object of `createBrowserRouter`) per original route, with the same `:param` names and
`path="*"` for the catch-all.
Do: `<Route path="/article/:slug" element={<Article />} />` (same App.tsx).
Don't: drop the not-found route; the original's unknown URLs show a page.

## setup.03 Build with the bundler and capture the output folder
- level: must
- check: G8

Capture the production build: the dev server adds hot reload, and Strict Mode runs mount effects twice there.
Do: `"build": "tsc --noEmit && vite build"` (react-conduit/package.json), then capture `dist/`.
Don't: capture the Vite dev server.

## setup.04 Read the API host from the same variable as the original
- level: must
- check: G9

web.scaffold.02 applies. Read the host at build time so one mock serves both builds.
Do: `const API_HOST = String(import.meta.env.VITE_API_HOST ?? '');` (react-conduit/src/services/api.ts).
Don't: hard-code a host, or add your own clock or random values; the driver freezes both.

## setup.05 Copy the stylesheet byte for byte
- level: should
- check: review

Link the original's global CSS from the same path (`public/main.css` in react-conduit) and port scoped styles to CSS
modules (packs/vue-to-react/mappings/styles-and-transitions.md).

## setup.06 Write JSX text with the original's spaces
- level: should
- check: review

JSX makes one text node per `{expression}` and drops whitespace that contains a newline. Write each text as one
template string with the original's spaces (packs/vue-to-react/mappings/what-the-check-sees.md).

## setup.07 Keep the accessible names of links
- level: should
- check: review

Give a link the same `aria-label` and `aria-current` the original renders; the compare matches controls by name and role.
