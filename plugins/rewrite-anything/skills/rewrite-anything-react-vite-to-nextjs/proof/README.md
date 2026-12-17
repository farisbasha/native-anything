# Proof

One sample, measured 16 and 17 December 2026 on a GitHub-hosted runner and on a Linux box. The pack's status is whatever
`rwa ledger show react-vite-to-nextjs` says; this page is the evidence behind it.

- Original: the React RealWorld (Conduit) app of TonyMckes, frontend folder, React 19.2, Vite 7, react-router-dom 7 with a
  `HashRouter`, axios, markdown-to-jsx, react-paginate, pinned at `5e127d8569b300e0a21dc2c20ea680da4967b1aa` (MIT), built with
  `vite build` after one recorded change: one line in `main.jsx` that points axios at the offline mock (the app relied on the Vite
  dev proxy for the API host).
- Port: [port](../examples/conduit/port), Next.js 16.5.2 App Router, JavaScript, a static export (`output: "export"`), React 19,
  the original's components, hooks, services, stylesheets and `public/` (see [the folder README](../examples/conduit/README.md)).
- Both built against [one offline mock API](../examples/conduit/mock-api) and captured by `rwa web capture` in the same headless
  Chrome, frozen clock, seeded random, animations off. The Next.js build lists two dynamic routes from that API, so the mock runs
  during `build-port.sh`.
- Viewports: phone 384 x 762 dp at 2.8125x (touch) and desktop 1280 x 900 at 1x.
- 11 states: home, tag feed (a tap on a popular tag), article, profile, profile favourites, login, register, not found (the route
  outside the page shell), and, after the sign-in form, home signed in, settings and editor. Nine of them start at a hash address
  (`/#/login`), the original's own, and the port redirects it.
- Reproduce: [gate.sh](../examples/conduit/gate.sh) (build both, capture, judge, report), or the
  [web-proof workflow](../../../.github/workflows/web-proof.yml): `gh workflow run web-proof.yml -f pair=react-vite-to-nextjs-conduit`.

## Result (first run of the first port)

| Viewport | Structure (11 states) | Replica, default thresholds (11 states) | Replica, strict (0 px budget) |
|---|---|---|---|
| desktop-1280 | 11 PASS | 11 PASS (ink match 100 %) | 11 of 11 at 0 px |
| galaxy-a22-5g | 11 PASS | 11 PASS | 11 of 11 at 0 px |

Showcase run: [50015931819](https://github.com/farisbasha/rewrite-anything/actions/runs/50015931819), dispatched on `main` (judge
and port at commit `c143c92`, which wrote the ledger entry `react-vite-to-nextjs/2026-12-17-50015931819`; the earlier run was [49910092674](https://github.com/farisbasha/rewrite-anything/actions/runs/49910092674) at `ba70c81`). 22 of 22
states pass, noise floor measured, Google Chrome 159.0.8154.58, Node 22.24.0, ubuntu26 image 20261214.36.1, React 19.3.1,
Next.js 16.5.2. The report in [results](results/proof-report.v0.json) is that run's report. The raw results and screenshots next to it are from the earlier run (49910092674) and were not re-extracted; in that run the screenshots of the original and the port are byte-identical (same md5) in all 22 pairs. Three of them are in [img](img).
Two earlier runs gave the same: the pull-request branch run [49896296213](https://github.com/farisbasha/rewrite-anything/actions/runs/49896296213)
(Chrome 158.0.8127.88) and the Linux box (Chrome for Testing 158.0.8127.18, Node 22.21.0), each 22 of 22 at 0 px.

Noise floor: the original captured twice differs by 0 px in every state at both sizes, so the pixel budget is 0 px.

Two things were found before the port could be judged, and neither was a pixel difference:

- The capture's static server answered every path that is not a file with the root `index.html`, which is right for a Vite build
  and wrong for a Next.js export (`/login` is `login.html`). A spike showed four deep links all rendering the home page. The server
  now looks for `<path>.html`, `<path>/index.html` and the export's `404.html` first (tested in `test/web-driver.test.ts`).
- The flow cannot tap the user menu (a `div` with a click handler), so the settings state sets the original's hash address after
  signing in; the port follows it with a `hashchange` listener.

## Seeded defects

Nine defects were planted one at a time in the port (`examples/conduit/mutants.sh`), each rebuilt, captured and compared with the
original's home and article captures on the desktop viewport. `fail` means the check flagged it. Measured 17 December 2026 on a Mac
(macOS 26.3, Google Chrome 159.0.8154.60, Node 22.24.0; both sides captured in that one run) with the judge of commit `b336941`. Raw
rows: [results/mutants.tsv](results/mutants.tsv). The captures are committed in
[examples/web-trust/seeded](../../../examples/web-trust/seeded), so a later judge is re-judged on them by
`test/web-seeded-defects.test.ts` and this table cannot go stale unnoticed.

| Seeded defect | Structure | Replica, default thresholds | Replica, strict | Caught |
|---|---|---|---|---|
| text-changed ("Global Feed" to "Global Feeds") | fail | fail | fail | yes |
| element-missing ("Read more..." removed) | fail | fail | fail | yes |
| block-shifted (40 px margin) | fail | fail | fail | yes |
| colour-slightly-off (brand colour a few steps) | fail | fail | fail | yes |
| whitespace-lost (no space between a link, `or` and a link in the comment form) | pass | fail | fail | yes |
| aria-current-dropped (current link loses `aria-current`) | fail | pass | pass | yes, by the structure check only |
| active-class-dropped (current link loses `active`) | fail | fail | fail | yes |
| hash-redirect-dropped (the redirect of `/#/article/x` removed) | fail | fail | fail | yes |
| text-node-split-counter (`( 3 )` as one text node) | pass | pass | pass | **no** |

Each check alone flags seven of the nine. Together they flag **eight of nine**, with the default thresholds and with the strict
budget alike. The one missed is a text node split: the words, the boxes and every pixel are the same, so there is nothing on the
page to see. The first version of this table (the judge before [#274](../../../docs/trust/web-default-defects.md), Linux box) read four for the
structure check, four for the default pixel check and seven for the strict one, and missed `aria-current`. Two things changed: the web
driver now records declared states such as `aria-current`, and the default tolerances of two pages in one browser are tighter. The port
did not change and still passes.

The whitespace row needs the text between two links, not a space next to an icon glyph: where the icon fonts cannot be loaded, the
second one changes nothing on screen.

## What the pack learned

| Rule | Basis |
|---|---|
| routing.01 to routing.12, state.01, state.03 to state.06, render.03, render.05, render.06, styles.01, styles.04, config.01, config.02 | applied in the port; the 22 states pass at 0 px with them |
| routing.06 | the export lists its dynamic pages from the API at build time; without `output: "export"` the same code served `/article/never-listed-slug` with 200 under `next start` (checked on the Linux box, Next 16.5.2) |
| routing.07, check.02 | the 9 hash-address states pass at 0 px; no run measured a port without the redirect |
| state.04 | read from the original's `AuthContext.jsx` (a module-level `localStorage` read); the port's production build has no console error or hydration warning on `/`, `/login`, `/#/article/x`, `/profile/x`, `/editor`, `/nope` (checked in headless Chrome on the Linux box). The signed-in direct load is not covered by the flow |
| routing.13 to routing.15, state.02, state.07, render.01, render.02, render.04, render.07, styles.02, styles.03, styles.05 | written from the Next.js and React documentation; **not exercised** by this sample, and marked so in the rules |

## Not measured

In this proof: Tailwind, `useSearchParams`, `next/image`, per-route titles, scrolling below the first viewport, hover and focus,
animations, behaviour after the first load (favourite, follow, publish, comments, the redirect of a signed-out user, a direct load of a
signed-in page), dark mode, other browsers or machines, Next.js versions other than 16.5, pages created after the build. The proof
loads a static export. CSS Modules, data-router loaders, server components that fetch, `next start`, a signed-in direct load and the
page without JavaScript are measured on the second application, [examples/tennis-shop](../examples/tennis-shop/README.md). The sample's markup is the RealWorld project's, shared by many frameworks, which is why a
first port could match this closely; another app is the next test. Fonts and the browser build change pixels: compare captures of
one run only.
