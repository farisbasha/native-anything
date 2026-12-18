# Third application: Actual Budget's web client (React 19 + Vite 8 + react-router 8 to Next.js 16)

The web client of [Actual](https://github.com/actualbudget/actual) (MIT, pinned at `e36b31a8`, no source edit of the original), ported
to the Next.js App Router with this pack and compared with the original in one headless Chrome, at a phone and a desktop viewport.
States, criteria and rules were published first: [PREREG.md](PREREG.md). What happened on the way: [PORT-LOG.md](PORT-LOG.md).

**What was ported and what was kept.** A framework migration of the client, not a rewrite of Actual: the entry (`index.html`,
`src/index.tsx`), the routing (react-router's route table to App Router folders, its hooks served by Next's router) and the build
(Vite's config and plugins to `next.config.mjs` and loaders) were ported; the React components of the client and its component
library, the engine (`loot-core`, built by its own config) and the sync-server were kept.

| File | What |
|---|---|
| `port/files/` | added to `packages/desktop-client`: `app/` (31 route folders, the settings layout, the reports' catch-all, not-found), `next.config.mjs`, `proxy.ts`, `next/` (the react-router adapter, the route elements, the build loaders, the engine staging) |
| `port/patches/actual-client.patch` | the three changed files of the original: the entry renders as a component, App drops `BrowserRouter`, FinancesApp renders the page where its route table was |
| `build-original.sh`, `start-original.sh`, `run-sides.sh`, `serve.mjs` | the original: its own build, its own sync-server, served with the sync-server's headers |
| `build-port.sh`, `start-port.sh` | the port: overlay applied, `next build --webpack`, standalone server plus the sync-server |
| `seed/` | the made-up budget both sides read (committed data folder, and the script that made it) |
| `flow.json` | 12 states at a phone and a desktop viewport |
| `mutants.sh` | the seeded defects, judged like the proof |
| `proof/img/` | two states of ledger run 50174439050 (budget, and reports in the Dark theme, desktop 1280), the original's and the port's capture from the run's artifact (byte-identical per state), for the proof poster `brand/posters/proof/actual-budget.png` |

The manifest is [packs/react-vite-to-nextjs/examples/actual-budget/web-proof.json](../../../packs/react-vite-to-nextjs/examples/actual-budget/web-proof.json).

## Result

| Run | Where | States | Result | Console |
|---|---|---|---|---|
| hosted branch, [50110174869](https://github.com/farisbasha/rewrite-anything/actions/runs/50110174869) | GitHub runner | - | build error (patch not applied, PORT-LOG 9), cancelled | - |
| hosted branch, [50112628561](https://github.com/farisbasha/rewrite-anything/actions/runs/50112628561) | GitHub runner | 12 x 2 | not judged: blank pages, the capture stopped (PORT-LOG 10) | - |
| **first complete run**, hosted branch, [50118129227](https://github.com/farisbasha/rewrite-anything/actions/runs/50118129227) | GitHub runner ubuntu, Chrome, Node 22, Next 16.5.1 | 12 x 2 | **18 of 24**: every signed-in state at 0 px; sign-in, deep-link-signed-out and files fail at both viewports on one line, the port number of the server address the client prints (PORT-LOG 11) | pass in every state |
| hosted branch after the setup fix (same address on both sides), [50129656941](https://github.com/farisbasha/rewrite-anything/actions/runs/50129656941) | same | 12 x 2 | **24 of 24**, structure 100 %, 0 px against a 0 px noise floor | pass in every state |

The ledger run on `main` follows this pull request; its result is in the proof ledger (`rwa ledger show react-vite-to-nextjs`).
The original against its second capture: 0 px in all 24 results in every run.

## Seeded defects

Run with `mutants.sh` on hosted runners ([run 50132486803](https://github.com/farisbasha/rewrite-anything/actions/runs/50132486803),
branch only), desktop viewport, all 12 states, judged against the original's captures of run 50118129227 (same address and data
as the passing run). Each defect is one change to the overlay, built, served and captured like the proof.

| Defect | Structure | Pixels | Console | Caught by, and what failed |
|---|---|---|---|---|
| `env-dev`: `import.meta.env.DEV` true (the build shim) | **fail** | **fail** | pass | caught: 10 of 12 states (the development-only parts of the screens) |
| `globals-css-dropped`: the root layout without the `index.html` styles | **fail** | **fail** | pass | caught: all 12 states |
| `settings-outlet-dropped`: the settings layout passes no outlet | **fail** | **fail** | **fail** | caught: the settings page is empty, so 4 later states could not be reached and the capture stopped before its second pass (hence the console column) |
| `reports-route-missing`: no `app/reports` folder | **fail** | **fail** | pass | caught: reports and reports-dark (the address falls to the start page) |
| `navlink-never-active`: the adapter's `NavLink` never active | **fail** | **fail** | pass | caught: structure in 6 states (`aria-current` of the sidebar and settings links), pixels only in settings and the theme menu |
| `route-ranking-reversed`: the adapter's descendant `<Routes>` prefer the least specific route | **fail** | **fail** | **fail** | caught: the signed-out screens' `/*` redirect wins, 10 states unreachable |
| `prerendered-with-nonce`: no per-request rendering (PORT-LOG 10) | **fail** | **fail** | **fail** | caught: blank pages, 10 states unreachable |
| `hydration-mismatch`: a hidden text that differs between server and browser in the client root | pass | pass | **fail** | caught **only by the console** (React error 418) in every state |
| `location-state-dropped`: `navigate` drops `state` | pass | pass | pass | **missed**: no compared state reads location state on its own page (`routing.19`) |
| `search-params-dropped`: `useLocation` without the query | pass | pass | pass | **missed**: no state of the flow has a query in its address (the register's search is typed, not in the URL at the desktop width) |
| `engine-hash-wrong`: the engine's worker file name not passed to the build | **fail** | **fail** | **fail** | caught: the worker cannot load its engine, the sign-in form never appears, 10 states unreachable |

9 of 11 caught. Two were missed, and both say what the flow does not exercise; neither is a difference a person sees on these 12
screens.

## Not measured

Scrolling, hover and focus, other browsers, editing (budget amounts, transactions), the onboarding tour, bank sync, the service
worker and offline mode (not ported), location state across a full reload (not ported, `routing.19`), multi-tab coordination,
other languages, the Electron and mobile builds, and the page without JavaScript (every screen is drawn in the browser, on both
sides).
