# Port log: Actual Budget's web client, React + Vite to Next.js

Pre-registration: [PREREG.md](PREREG.md) (merged in #461 before any file of the port). The port is an overlay on the pinned
original: [port/files/](port/files) are added to `packages/desktop-client`, [port/patches/](port/patches) change three of its files.

## What I read

- This pack: `SKILL.md`, `mappings/routing-and-navigation.md`, `mappings/rendering-and-hydration.md`, `mappings/build-and-config.md`,
  `mappings/styles-and-assets.md`, `mappings/data-and-state.md`, `mappings/what-the-check-sees.md`, the tennis shop's README.
- The original at the pin: `packages/desktop-client/index.html`, `vite.config.mts`, `src/index.tsx`, `src/browser-preload.js`,
  `src/components/App.tsx`, `FinancesApp.tsx`, `manager/ManagementApp.tsx`, `reports/ReportRouter.tsx`, `Titlebar.tsx`,
  `mobile/MobileNavTabs.tsx`, `settings/SettingsNavLink.tsx`, `common/Link.tsx`, `sidebar/SidebarMenuRoute.tsx`,
  `hooks/useNavigate.ts`, `StartPageRedirect.tsx`, `packages/loot-core/vite.config.mts`, `packages/sync-server/src/app.ts`, its
  Dockerfiles.
- react-router 8's matching and `NavLink` behaviour, from the original's use of it (64 files import it: `useLocation` 38,
  `useParams` 24, `Routes`/`Route` 8 each, `useSearchParams` 7, `Navigate` 6, `NavLink` 3, `useMatch` 2, `useHref` 2, `Outlet`
  1, `matchPath` 1; `BrowserRouter` in `App.tsx`; `MemoryRouter` in tests only).

## Log

1. **Pack silent: an application that is client-only by design.** Every screen of Actual needs the engine (a database in a web
   worker) and reads `window` and `navigator` when its modules load (`loot-core/src/shared/platform.ts`). Nothing can render on the
   server. The root layout loads the old entry with `next/dynamic` and `ssr: false`, and so does every page. Evidence:
   `app/client-root.tsx`, the pages under `app/`.
2. **Pack silent: react-router inside components, 64 files.** The pack's routing rules move route tables to folders and swap
   hooks file by file (`routing.*`). Here the top-level table (FinancesApp, 31 routes) moved to App Router folders, but four
   descendant `<Routes>` tables live inside components (the title bar, the reports, the signed-out screens, the phone tab bar) and
   64 files call the hooks. Rewriting 64 files would change the components the port is meant to keep. Instead the bundler maps
   `react-router` to one adapter (`next/react-router.tsx`) that serves the same API from `next/navigation` and a route scope the
   pages set. Evidence: `next.config.mjs` (`resolve.alias`), `next/react-router.tsx`.
3. **Pack silent: location state.** react-router keeps `state` in the history entry; components read it (`Account.tsx`
   `focusTransactionId`, `filterConditions`; the mobile rule editor). Next's App Router owns `history.state`, so the adapter keeps
   the state per address in memory. A full reload loses it (react-router would keep it); no state in the flow depends on that.
4. **Pack silent: the build is Vite-only in six places.** `import.meta.env` (build values), `import.meta.glob` (translations),
   `?inline` CSS, `?sharedworker`, `virtual:pwa-register`, and the `global` shim. Each became a loader or plugin in
   `next.config.mjs` (`next/vite-features-loader.cjs`, `next/sharedworker-loader.cjs`, `next/pwa-register.ts`, `ProvidePlugin`). The
   bundling probe before the pre-registration had shown these six.
5. **Pack silent: the engine is a separate build.** Vite's config builds `loot-core` with its own Vite config and copies it to
   `public/kcab`, with the data files. `next/stage-engine.mjs` does the same steps before `next build` (the engine is kept, not
   ported).
6. **Pack silent: a strict content security policy.** The sync-server's policy has no `'unsafe-inline'` for scripts; the App Router
   writes its page data in inline scripts. `proxy.ts` sends the same policy with a per-response nonce instead.
7. **Pack silent: the backend's paths on the client's address.** Actual's client finds its server at its own origin. `next.config.mjs`
   rewrites the sync-server's paths to it; `/enablebanking/auth_callback` is a client page inside a server path and is excluded.
8. **Not ported: the service worker** (offline cache and update prompt, `vite-plugin-pwa`). `registerSW` is a stand-in that never
   reports an update. Not in the compared states.

9. **Build error, first hosted run ([50110174869](https://github.com/farisbasha/rewrite-anything/actions/runs/50110174869), cancelled
   after the build):** `git apply` run inside `packages/desktop-client` skipped the patch without an error (paths in a patch are
   read from the repository's top), so the build compiled the unchanged entry and warned that `WideNotSupported` is not exported.
   `build-port.sh` now applies with `--directory` from the top and stops when FinancesApp is unchanged. Build time otherwise:
   3 min 49 s, `next build` 70 s. Not a run of the port (nothing was captured).

10. **Second hosted run ([50112628561](https://github.com/farisbasha/rewrite-anything/actions/runs/50112628561)): the port built
    (patch applied, 70 s `next build`, 151 MB archive) and every page stayed blank.** Not judged: the capture job stopped after 10
    of 12 states could not be reached; the run uploaded no captures. A debug run of the same build
    ([50117448930](https://github.com/farisbasha/rewrite-anything/actions/runs/50117448930), branch only) showed
    React error 412, "Connection closed", on every page, and the HTML came from the prerender cache (`x-nextjs-cache: HIT`). The
    pages were prerendered at build time, so their inline scripts (the App Router's page data) had no nonce, and the content
    security policy of entry 6 blocked them. Fix: the root layout renders per request (`dynamic = 'force-dynamic'`). **Pack wrong
    by omission** (`render.*` says nothing about a nonce policy): a nonce needs dynamic rendering.

11. **First complete run: third hosted run, [50118129227](https://github.com/farisbasha/rewrite-anything/actions/runs/50118129227)**
    (branch, `fail_on: none`, judge and port at the branch head). **9 of 12 states pass at each viewport, 18 of 24 results**: every
    signed-in state (budget, register, search, reports, settings, the theme menu, the three Dark states) at 0 px, structure
    100 %, no console message. The three signed-out states (sign-in, deep-link-signed-out, files) fail at both viewports, 3153 px,
    and the structure check names the one text that differs: the footer "Using server: http://127.0.0.1:18097" against
    "...:18098". The client prints its own origin, and the proof ran the port on another port than the original. Not a defect of
    the port; the setup. `web-proof.json` now runs the port at the original's address (the two sides are captured one after the
    other, docs/web-proofs.md), and its sync-server moves with it. Kept as the first run's numbers.

## Turned into rules

- `render.09`: from entry 1 (a client-only application under the App Router).
- `routing.18`: from entry 2 (react-router inside components: one adapter instead of 64 rewritten files).
- `routing.19`: from entry 3 (location state).
- `config.08`: from entry 4 (Vite-only module features).
- `config.09`: from entry 5 (build steps inside Vite plugins).
- `render.10`: from entries 6 and 10 (a nonce policy needs rendering per request).
- `config.10`: from entry 7 (the backend's paths on the client's origin).
- `config.11`: from entry 9 (an overlay port; `git apply` from a subfolder).
- `check.11`: from entry 11 (an application that prints its own origin).

## Not turned into rules

- Entry 8 (the service worker): not ported, listed under "Not measured"; one application, no evidence of how a port should do it.
- The sync-server's own rate limit (500 requests a minute, static files included), found before the pre-registration: a property of
  this application's deployment, handled in the proof setup (`serve.mjs`), not in the port.
