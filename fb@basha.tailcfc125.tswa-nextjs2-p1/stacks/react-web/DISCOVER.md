---
when: phase=discover
evidence: packs/vue-to-react/examples/conduit/react-conduit
---
# React web: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` per React web app (Vite, Create React App or webpack).

## run.01 Take build from scripts.build and serve the output folder
- level: must
- check: G2

web.discover.03 applies. Vite builds into `dist/`, Create React App into `build/`; `rwa web capture` takes the folder
or a URL that serves it. `scripts.dev` or the CRA `start` script only show the dev port and the variables.
Do: `"build": {"command": "npm run build", "evidence": {"file": "package.json", "quote": "\"build\": \"tsc -b && vite build\""}}`
(test/fixtures/detect/react-vite/package.json).
Don't: record `npm run dev` or `react-scripts start` as the run the proof captures.

## screens.01 List routes with rwa routes, then confirm each
- level: must
- check: G1

Run `rwa routes <app dir> --json` and set `surface.source: "rwa-routes"`. It reads `createBrowserRouter`,
`createHashRouter`, `useRoutes` objects and JSX `<Route>` trees, not routes spread from another module or built in a
loop: when `warnings` is not empty, read the router yourself. Quote each route; write `:slug` as `{slug}` with a sample.
Do: `<Route path="/article/:slug" element={<Article />} />` (packs/vue-to-react/examples/conduit/react-conduit/src/App.tsx)
gives `{"name": "article", "route": "/#/article/{slug}"}` under its `HashRouter`.
Don't: give a URL to a `?Name` entry; it is a view switched by state, so name it and add an unknown.

## screens.02 Record the history mode and basename in every route
- level: must
- check: G1

`HashRouter` and `createHashRouter` put routes after `/#`. A `basename`, Vite's `base` or the CRA `homepage` field
puts them under a folder. Write each route as the browser opens it.
Do: quote `import { HashRouter, Route, Routes } from 'react-router-dom';` (same App.tsx) and start every route with `/#/`.
Don't: drop the basename; every captured URL then misses the app.

## auth.01 Find where the token is stored and sent
- level: must
- check: G1

Search `localStorage`, auth providers and the header the API client adds. Record kind, header and login path.
Do: quote `token ? { Authorization:` (packs/vue-to-react/examples/conduit/react-conduit/src/services/api.ts), `"auth": {"kind": "token", "header": "Authorization"}`.
Don't: mark a screen signed-in from its name; read the guard (`<Navigate to="/login">`) that protects it.

## seed.01 Point the build at a mock or seeded API
- level: must
- check: G1

web.discover.02 applies. Record `VITE_*` names from `import.meta.env` or `REACT_APP_*` names from `process.env` in `env`.
Do: env `VITE_API_HOST`, quoting `import.meta.env.VITE_API_HOST` in the same file.
Don't: plan to capture against a live public API; no mock or seed is a blocking unknown.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
