---
when: phase=scaffold|port|fix
evidence: packs/vue-to-react/mappings/state-and-routing.md
---
# Vue: arriving (the port is Vue)

## setup.01 Use the original's history mode and base
- level: must
- check: G10

Each flow state opens a URL, so the port's URLs must match the original's.
Do: `createWebHashHistory()` for a `HashRouter` original; `createWebHistory(base)` with Vite `base` for `basename`.
Don't: switch between hash and path URLs in the port.

## setup.02 Give every original route a record with the same path
- level: must
- check: G10

Write one `{ path, name, component }` per original route, with the same `:param` names and a catch-all
`/:pathMatch(.*)*` for the original's `path="*"`.
Do: `{ path: '/article/:slug', name: 'article', component: Article }` for `<Route path="/article/:slug">`.
Don't: drop the not-found route; the original's unknown URLs show a page.

## setup.03 Build with vite build and capture the output folder
- level: must
- check: G8

Set `"build": "vite build"` and capture `dist/` (web.discover.03 applies to the port too).
Do: `npm run build`, then `rwa web capture dist --flow flow.json --device <profile> --out out/<device>/port`.
Don't: capture `npm run dev`.

## setup.04 Read the API host from the same variable as the original
- level: must
- check: G9

web.scaffold.02 applies. Read the host through `import.meta.env` so one mock serves both builds.
Do: `import.meta.env.VITE_API_HOST` when the original reads `VITE_API_HOST`.
Don't: hard-code a host, or add your own clock or random values; the driver freezes both.

## setup.05 Write template text with the original's spaces
- level: should
- check: review

Vue condenses template whitespace to one space and joins an interpolation with the text around it into one node. Lay
the template out so each text node carries the same characters as the original's.

## setup.06 Keep transitions out of the capture
- level: should
- check: review

The web driver switches animations off. Keep the original's transition class names on `<Transition>` so its CSS still
applies, and check motion another way.

## setup.07 Load fonts from public/, not a CDN
- level: should
- check: review

Serve the original's font files from `public/` with the same `@font-face` rules, so no capture waits on a remote host.
