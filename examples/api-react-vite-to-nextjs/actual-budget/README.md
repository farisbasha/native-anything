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

The manifest is [packs/react-vite-to-nextjs/examples/actual-budget/web-proof.json](../../../packs/react-vite-to-nextjs/examples/actual-budget/web-proof.json).

## Result

RESULTS

## Seeded defects

DEFECTS

## Not measured

Scrolling, hover and focus, other browsers, editing (budget amounts, transactions), the onboarding tour, bank sync, the service
worker and offline mode (not ported), location state across a full reload (not ported, `routing.19`), multi-tab coordination,
other languages, the Electron and mobile builds, and the page without JavaScript (every screen is drawn in the browser, on both
sides).
