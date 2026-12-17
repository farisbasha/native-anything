---
when: phase=discover
evidence: packs/vue-to-react/examples/conduit
---
# Vue: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` per Vue app (Vite, or Vue CLI on older projects).

## run.01 Take build from scripts.build and serve the output folder
- level: must
- check: G2

web.discover.03 applies. Vite's `vite build` writes `dist/`; `rwa web capture` takes that folder or a URL that serves
it (`vite preview`). `scripts.dev` shows the dev port and the variables the app expects, and nothing more.
Do: `"build": {"command": "npm run build", "evidence": {"file": "package.json", "quote": "\"build\": \"vite build\""}}`
(test/fixtures/detect/vue/package.json).
Don't: record `npm run dev` (`"dev": "vite"`) as the run the proof captures; it serves a dev build with hot reload.

## screens.01 Read the routes array yourself
- level: must
- check: G1

`rwa routes` reads Next.js and React web, not Vue: set `surface.source: "agent"`. Read `createRouter(...)` and every
`{ path, name, component }` record. A child path without a leading `/` joins its parent's path; a `redirect` record is
not a screen; `/:pathMatch(.*)*` is the not-found screen. Write `:slug` as `{slug}` with a sample.
Do: `export default [{ path: '/' }];` (test/fixtures/detect/vue/src/router/index.ts) gives `{"name": "home", "route": "/"}`.
Don't: list only the routes linked from the home page; guarded and parameter routes are the ones nobody clicks to.

## screens.02 Record the history mode and base in every route
- level: must
- check: G1

`createWebHashHistory()` puts routes after `/#`; `createWebHistory(import.meta.env.BASE_URL)` puts them under Vite's
`base`. Quote the history line and write each route as the browser opens it.
Do: `/#/login` for a hash router, as `"start": "/#/login"` in packs/vue-to-react/examples/conduit/flow.json.
Don't: write `/login` for a hash router, or drop the base folder of a history router.

## auth.01 Find the guard and the store that hold the session
- level: must
- check: G1

Search `beforeEach`, `beforeEnter`, the user store (Pinia `defineStore`, Vuex) and `localStorage` keys. Record kind,
header and the login path from the API client. Mark a screen's auth from its guard, not from its name.
Do: quote the guard that redirects a signed-out user and the line that sets the `Authorization` header.
Don't: set `kind: "none"` because the home page renders signed out.

## seed.01 Point the build at a mock or seeded API
- level: must
- check: G1

web.discover.02 applies. Record `VITE_*` names read through `import.meta.env` in `env`, and the mock server if one exists.
Do: env `VITE_API_HOST`, quoting `export VITE_API_HOST=` (packs/vue-to-react/examples/conduit/build-original.sh); seed
from `mock-api/server.mjs` in the same folder.
Don't: plan to capture against a live public API; no mock or seed is a blocking unknown.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
